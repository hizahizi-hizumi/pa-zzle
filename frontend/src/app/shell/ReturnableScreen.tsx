import { type ReactNode, useLayoutEffect, useState } from "react";
import { type To, useNavigationType } from "react-router";
import { PreviousScreenLink } from "@/app/navigation/PreviousScreenLink";

type ReturnableScreenProps = {
  title: string;
  titleSubject?: string;
  directOpenBackTo: To;
  children: ReactNode;
};

export function ReturnableScreen({
  title,
  titleSubject,
  directOpenBackTo,
  children,
}: ReturnableScreenProps) {
  const navigationType = useNavigationType();
  const [isReturned] = useState(navigationType === "POP");

  // 前の画面を送った位置のまま開かない。
  useLayoutEffect(() => {
    if (!isReturned) window.scrollTo(0, 0);
  }, [isReturned]);

  return (
    <section className="mx-auto w-full max-w-3xl">
      <PreviousScreenLink directOpenBackTo={directOpenBackTo} />
      <header className="mt-1 mb-6 flex flex-wrap items-baseline gap-x-2">
        <h1 className="text-screen-title">{title}</h1>
        {titleSubject !== undefined && (
          <p className="text-supporting text-muted-foreground">
            {titleSubject}
          </p>
        )}
      </header>
      {children}
    </section>
  );
}
