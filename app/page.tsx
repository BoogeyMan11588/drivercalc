import OperationsDashboard from '@/components/operations/operations-dashboard';
import WeatherOutlook from '@/components/weather-outlook';

export default function Home() {
  return (
    <>
      <WeatherOutlook />
      <OperationsDashboard />
    </>
  );
}
