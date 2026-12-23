pipeline {
  agent any

  environment {
    COMPOSE_DIR = '/Users/bunsan/Desktop/Projects/Ekran/pos-ui'
    IMAGE_NAME  = 'pos-ui-ui'
  }

  stages {
    stage('Lint') {
      steps {
        sh '''
          docker build -f - . <<'EOF'
          FROM node:24-alpine
          WORKDIR /app
          COPY package.json package-lock.json ./
          RUN npm ci
          COPY . .
          RUN npm run lint
          EOF
        '''
      }
    }

    stage('Build Docker Image') {
      steps {
        sh '''
          API_URL=$(grep -E '^NEXT_PUBLIC_API_URL=' "${COMPOSE_DIR}/.env" | tail -n 1 | cut -d'=' -f2-)
          API_URL=${API_URL:-http://localhost:3000/api/v1}
          echo "Building pos-ui with NEXT_PUBLIC_API_URL=${API_URL}"
          docker build \
            --build-arg NEXT_PUBLIC_API_URL="${API_URL}" \
            -t ${IMAGE_NAME}:latest .
        '''
      }
    }

    stage('Deploy Local Container') {
      steps {
        sh '''
          docker compose -p pos-ui -f "${COMPOSE_DIR}/docker-compose.yml" up -d --no-build --force-recreate ui
          docker image prune -f
        '''
      }
    }

    stage('Health Check') {
      steps {
        sh '''
          for i in $(seq 1 15); do
            if curl -fsS -o /dev/null http://host.docker.internal:3001/; then
              echo "pos-ui is healthy!"
              exit 0
            fi
            sleep 2
          done
          echo "pos-ui failed health check"
          docker logs --tail 50 pos-ui
          exit 1
        '''
      }
    }
  }
}
