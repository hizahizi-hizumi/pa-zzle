import { useNavigate } from "react-router";
import { openedFromScreenState } from "@/app/navigation/previous-screen";
import { ReturnableScreen } from "@/app/shell/ReturnableScreen";
import { AboutApp } from "@/components/AboutApp";
import { useRecordOwnerId } from "@/features/records/hooks/use-record-owner-id";

export function AboutView() {
  const navigate = useNavigate();
  const recordOwnerId = useRecordOwnerId();

  return (
    <ReturnableScreen title="このアプリについて" directOpenBackTo="/">
      <AboutApp
        recordOwnerId={recordOwnerId}
        onOpenLicenses={() =>
          navigate("/about/licenses", { state: openedFromScreenState })
        }
      />
    </ReturnableScreen>
  );
}
