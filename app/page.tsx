import OperationsDashboard from '@/components/operations/operations-dashboard';
import WeatherOutlook from '@/components/weather-outlook';
import { DefaultDashboardRedirect } from '@/components/default-dashboard-redirect';

export default function Home() {
  return (
    <>
      <DefaultDashboardRedirect />
      <WeatherOutlook />
      <OperationsDashboard />
    </>
  );
}
