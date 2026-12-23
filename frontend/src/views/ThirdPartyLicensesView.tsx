import { BackLink } from "@/components/BackLink";
import { ThirdPartyLicenses } from "@/components/ThirdPartyLicenses";

export function ThirdPartyLicensesView() {
  return (
    <section className="mx-auto w-full max-w-3xl">
      <BackLink to="/about" />
      <header className="mt-1 mb-6">
        <h1 className="text-screen-title">第三者の著作権表示</h1>
      </header>
      <ThirdPartyLicenses />
    </section>
  );
}
