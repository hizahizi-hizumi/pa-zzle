import { AboutApp } from "@/components/AboutApp";
import { HomeBackLink } from "@/components/HomeBackLink";
import { useNavigate } from "@/router";

export function AboutView() {
  const navigate = useNavigate();

  return (
    <section className="mx-auto w-full max-w-3xl">
      <HomeBackLink />
      <header className="mt-1 mb-6">
        <h1 className="text-screen-title">このアプリについて</h1>
      </header>
      <AboutApp onOpenLicenses={() => navigate("/about/licenses")} />
    </section>
  );
}
