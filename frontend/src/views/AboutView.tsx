import { AboutApp } from "@/components/AboutApp";
import { HomeBackLink } from "@/components/HomeBackLink";
import { useRecordOwnerId } from "@/features/records/hooks/use-record-owner-id";
import { useNavigate } from "@/router";

export function AboutView() {
  const navigate = useNavigate();
  const recordOwnerId = useRecordOwnerId();

  return (
    <section className="mx-auto w-full max-w-3xl">
      <HomeBackLink />
      <header className="mt-1 mb-6">
        <h1 className="text-screen-title">このアプリについて</h1>
      </header>
      <AboutApp
        recordOwnerId={recordOwnerId}
        onOpenLicenses={() => navigate("/about/licenses")}
      />
    </section>
  );
}
