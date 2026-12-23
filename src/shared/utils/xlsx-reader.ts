// Lightweight zero-dependency .xlsx (Office Open XML) reader using native Web DecompressionStream

interface ZipEntry {
  name: string
  compressionMethod: number
  compressedSize: number
  localHeaderOffset: number
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) =>
      String.fromCodePoint(Number.parseInt(hex, 16)),
    )
    .replace(/&#(\d+);/g, (_m, dec: string) =>
      String.fromCodePoint(Number.parseInt(dec, 10)),
    )
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
}

function findZipEntries(bytes: Uint8Array): Map<string, ZipEntry> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const decoder = new TextDecoder("utf-8")

  // Locate End of Central Directory (EOCD) signature 0x06054b50 from the end
  let eocdOffset = -1
  const minOffset = Math.max(0, bytes.length - 65557)
  for (let i = bytes.length - 22; i >= minOffset; i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i
      break
    }
  }
  if (eocdOffset === -1) {
    throw new Error("Invalid XLSX file: ZIP directory not found")
  }

  const totalEntries = view.getUint16(eocdOffset + 10, true)
  const centralDirOffset = view.getUint32(eocdOffset + 16, true)

  const entries = new Map<string, ZipEntry>()
  let cursor = centralDirOffset

  for (let i = 0; i < totalEntries; i += 1) {
    if (view.getUint32(cursor, true) !== 0x02014b50) break
    const compressionMethod = view.getUint16(cursor + 10, true)
    const compressedSize = view.getUint32(cursor + 20, true)
    const fileNameLen = view.getUint16(cursor + 28, true)
    const extraLen = view.getUint16(cursor + 30, true)
    const commentLen = view.getUint16(cursor + 32, true)
    const localHeaderOffset = view.getUint32(cursor + 42, true)

    const name = decoder.decode(
      bytes.subarray(cursor + 46, cursor + 46 + fileNameLen),
    )
    entries.set(name, {
      name,
      compressionMethod,
      compressedSize,
      localHeaderOffset,
    })

    cursor += 46 + fileNameLen + extraLen + commentLen
  }

  return entries
}

async function readZipEntryText(
  bytes: Uint8Array,
  entry: ZipEntry,
): Promise<string> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const offset = entry.localHeaderOffset
  if (view.getUint32(offset, true) !== 0x04034b50) {
    throw new Error(`Invalid ZIP local header for ${entry.name}`)
  }

  const fileNameLen = view.getUint16(offset + 26, true)
  const extraLen = view.getUint16(offset + 28, true)
  const dataStart = offset + 30 + fileNameLen + extraLen
  const compressed = bytes.subarray(dataStart, dataStart + entry.compressedSize)

  if (entry.compressionMethod === 0) {
    return new TextDecoder("utf-8").decode(compressed)
  }

  if (entry.compressionMethod === 8) {
    const stream = new Blob([new Uint8Array(compressed)])
      .stream()
      .pipeThrough(new DecompressionStream("deflate-raw"))
    return new Response(stream).text()
  }

  throw new Error(`Unsupported ZIP compression method: ${entry.compressionMethod}`)
}

function colLettersToIndex(letters: string): number {
  let idx = 0
  for (let i = 0; i < letters.length; i += 1) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64)
  }
  return idx - 1
}

function parseSharedStringsXml(xml: string): string[] {
  const result: string[] = []
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g
  const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g

  let siMatch: RegExpExecArray | null
  while ((siMatch = siRegex.exec(xml)) !== null) {
    const inner = siMatch[1] ?? ""
    let combined = ""
    tRegex.lastIndex = 0
    let tMatch: RegExpExecArray | null
    while ((tMatch = tRegex.exec(inner)) !== null) {
      combined += decodeXmlEntities(tMatch[1] ?? "")
    }
    result.push(combined)
  }
  return result
}

function parseWorksheetXml(xml: string, sharedStrings: string[]): string[][] {
  const matrix: string[][] = []
  const rowRegex = /<row\b[^>]*>([\s\S]*?)<\/row>/g
  const cellRegex = /<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g

  let rowMatch: RegExpExecArray | null
  while ((rowMatch = rowRegex.exec(xml)) !== null) {
    const rowInner = rowMatch[1] ?? ""
    const rowCells: string[] = []
    let fallbackCol = 0

    cellRegex.lastIndex = 0
    let cellMatch: RegExpExecArray | null
    while ((cellMatch = cellRegex.exec(rowInner)) !== null) {
      const attrs = cellMatch[1] ?? ""
      const body = cellMatch[2] ?? ""

      const refMatch = /\br="([A-Z]+)\d+"/.exec(attrs)
      const colIdx = refMatch ? colLettersToIndex(refMatch[1]!) : fallbackCol
      fallbackCol = colIdx + 1

      const typeMatch = /\bt="([^"]+)"/.exec(attrs)
      const cellType = typeMatch ? typeMatch[1] : ""

      let value = ""
      if (cellType === "inlineStr") {
        const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g
        let tMatch: RegExpExecArray | null
        while ((tMatch = tRegex.exec(body)) !== null) {
          value += decodeXmlEntities(tMatch[1] ?? "")
        }
      } else {
        const vMatch = /<v\b[^>]*>([\s\S]*?)<\/v>/.exec(body)
        if (vMatch) {
          const raw = decodeXmlEntities(vMatch[1] ?? "")
          if (cellType === "s") {
            const idx = Number.parseInt(raw, 10)
            value = Number.isFinite(idx) ? (sharedStrings[idx] ?? "") : ""
          } else {
            value = raw
          }
        }
      }

      while (rowCells.length <= colIdx) {
        rowCells.push("")
      }
      rowCells[colIdx] = value.trim()
    }

    if (rowCells.some((cell) => cell.length > 0)) {
      matrix.push(rowCells)
    }
  }

  return matrix
}

export interface XlsxSheet {
  name: string
  matrix: string[][]
}

function parseWorkbookSheetsMeta(
  workbookXml: string,
  relsXml: string | null,
): Array<{ name: string; target: string }> {
  const relMap = new Map<string, string>()
  if (relsXml) {
    const relRegex = /<Relationship\b([^>]*?)\/>/g
    let relMatch: RegExpExecArray | null
    while ((relMatch = relRegex.exec(relsXml)) !== null) {
      const attrs = relMatch[1] ?? ""
      const id = /\bId="([^"]+)"/.exec(attrs)?.[1]
      const target = /\bTarget="([^"]+)"/.exec(attrs)?.[1]
      if (id && target) {
        const normalized = target.startsWith("/")
          ? target.slice(1)
          : target.startsWith("xl/")
            ? target
            : `xl/${target.replace(/^\.\//, "")}`
        relMap.set(id, normalized)
      }
    }
  }

  const sheets: Array<{ name: string; target: string }> = []
  const sheetRegex = /<sheet\b([^>]*?)\/>/g
  let sheetMatch: RegExpExecArray | null
  let fallbackIndex = 1
  while ((sheetMatch = sheetRegex.exec(workbookXml)) !== null) {
    const attrs = sheetMatch[1] ?? ""
    const rawName = /\bname="([^"]+)"/.exec(attrs)?.[1]
    const relId = /\br:id="([^"]+)"/.exec(attrs)?.[1]
    const name = rawName ? decodeXmlEntities(rawName) : `Sheet ${fallbackIndex}`
    const target =
      (relId ? relMap.get(relId) : undefined) ??
      `xl/worksheets/sheet${fallbackIndex}.xml`
    sheets.push({ name, target })
    fallbackIndex += 1
  }

  return sheets
}

export async function parseXlsxWorkbook(
  buffer: ArrayBuffer,
): Promise<XlsxSheet[]> {
  const bytes = new Uint8Array(buffer)
  const entries = findZipEntries(bytes)

  const sharedStringsEntry = entries.get("xl/sharedStrings.xml")
  const sharedStrings = sharedStringsEntry
    ? parseSharedStringsXml(await readZipEntryText(bytes, sharedStringsEntry))
    : []

  const workbookEntry = entries.get("xl/workbook.xml")
  const relsEntry = entries.get("xl/_rels/workbook.xml.rels")

  const results: XlsxSheet[] = []

  if (workbookEntry) {
    const workbookXml = await readZipEntryText(bytes, workbookEntry)
    const relsXml = relsEntry ? await readZipEntryText(bytes, relsEntry) : null
    const meta = parseWorkbookSheetsMeta(workbookXml, relsXml)

    for (const sheetMeta of meta) {
      const entry = entries.get(sheetMeta.target)
      if (!entry) continue
      const sheetXml = await readZipEntryText(bytes, entry)
      const matrix = parseWorksheetXml(sheetXml, sharedStrings)
      if (matrix.length > 0) {
        results.push({ name: sheetMeta.name, matrix })
      }
    }
  }

  if (results.length === 0) {
    const sheetEntries = Array.from(entries.entries())
      .filter(
        ([name]) =>
          name.startsWith("xl/worksheets/sheet") && name.endsWith(".xml"),
      )
      .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))

    for (let i = 0; i < sheetEntries.length; i += 1) {
      const [, entry] = sheetEntries[i]!
      const sheetXml = await readZipEntryText(bytes, entry)
      const matrix = parseWorksheetXml(sheetXml, sharedStrings)
      if (matrix.length > 0) {
        results.push({ name: `Sheet ${i + 1}`, matrix })
      }
    }
  }

  if (results.length === 0) {
    throw new Error("No worksheet found inside XLSX file")
  }

  return results
}

export async function parseXlsxBuffer(buffer: ArrayBuffer): Promise<string[][]> {
  const sheets = await parseXlsxWorkbook(buffer)
  return sheets[0]?.matrix ?? []
}
