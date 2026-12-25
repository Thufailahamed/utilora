import type { Metadata } from "next";
import { authorized } from "../../actions";
import { ForecastCalculator } from "./forecast-calculator";

export const metadata: Metadata = { title: "Revenue forecasting" };

export default async function MonetizationForecastingPage() {
  if (!(await authorized())) return null;
  return (
    <>
      <div className="page-head">
        <div>
          <p className="eyebrow">Monetization</p>
          <h1>Revenue forecasting dashboard</h1>
          <p>
            Internal hypothetical calculator for traffic, ad density, fill rate,
            RPM/eCPM, growth, regional mix and infrastructure costs. It works
            without a backend and never presents estimates as actual revenue.
          </p>
        </div>
        <span className="badge badge-warning">Hypothetical estimates</span>
      </div>
      <ForecastCalculator />
    </>
  );
}
