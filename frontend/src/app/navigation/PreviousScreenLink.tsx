import type { MouseEvent } from "react";
import { type To, useLocation, useNavigate } from "react-router";
import { isOpenedFromScreen } from "@/app/navigation/previous-screen";
import { BackLink } from "@/components/BackLink";

type PreviousScreenLinkProps = {
  directOpenBackTo: To;
};

function opensElsewhere(event: MouseEvent): boolean {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

export function PreviousScreenLink({
  directOpenBackTo,
}: PreviousScreenLinkProps) {
  const { state } = useLocation();
  const navigate = useNavigate();

  function goBack(event: MouseEvent) {
    if (!isOpenedFromScreen(state) || opensElsewhere(event)) return;
    event.preventDefault();
    navigate(-1);
  }

  return <BackLink to={directOpenBackTo} replace onClick={goBack} />;
}
