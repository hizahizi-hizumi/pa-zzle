import { ReturnableScreen } from "@/app/shell/ReturnableScreen";
import { ThirdPartyLicenses } from "@/components/ThirdPartyLicenses";

export function ThirdPartyLicensesView() {
  return (
    <ReturnableScreen title="第三者の著作権表示" directOpenBackTo="/about">
      <ThirdPartyLicenses />
    </ReturnableScreen>
  );
}
