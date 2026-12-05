"use client"
import { dashboardService } from "@/src/shared/apis/services/dashboard.service";
import ExampleLoadingView from "@/src/shared/views/example-loading-view"
import { useEffect } from "react";

export default function ExamplePage() {

  useEffect(() => {
    fetchData();
  });

  const fetchData = async () => {
    try {
      const result = await dashboardService.getDashboardKPISummaryCards();
      console.log(result);
    } catch (error) {
      console.error("Error fetching data:", error);
    }
  };
  return <ExampleLoadingView />
}
