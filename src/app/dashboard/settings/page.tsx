import { requireBusinessContext } from "@/server/session";
import { BusinessForm } from "@/components/settings/business-form";
import type { BusinessInput } from "@/validations/business";

export const metadata = { title: "Settings | SmartBiz Finance" };

export default async function SettingsPage() {
  const { business } = await requireBusinessContext("business:manage");
  const defaults: BusinessInput = {
    name: business.name,
    category: business.category as BusinessInput["category"],
    phone: business.phone ?? "",
    email: business.email ?? "",
    address: business.address ?? "",
  };
  return (
    <div className="mx-auto max-w-xl">
      <h1 className="text-2xl font-bold text-navy">Business settings</h1>
      <p className="mt-1 text-sm text-slate-600">Update your business profile.</p>
      <div className="mt-6 rounded-2xl bg-white p-6 shadow-sm"><BusinessForm defaults={defaults} /></div>
    </div>
  );
}
