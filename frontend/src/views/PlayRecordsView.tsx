import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  useLocation,
  useNavigate as useReactRouterNavigate,
  useSearchParams,
} from "react-router";
import { createGameNavigation } from "@/app/game-integration/game-navigation";
import {
  describePlayTimelineEntry,
  findPlayTimelineEntryDestination,
  listCatalogPlayTimelineEntries,
} from "@/app/game-integration/play-timeline";
import { HomeBackLink } from "@/components/HomeBackLink";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useArrivingPlayRecords } from "@/features/records/hooks/use-arriving-play-records";
import type { PlayTimelineEntry } from "@/features/records/play-timeline";
import {
  readPlayAttemptsSnapshot,
  subscribePlayAttempts,
} from "@/features/records/read-play-history";
import { ArrivingRecordsNotice } from "@/features/records/ui/ArrivingRecordsNotice";
import {
  isDocumentVisible,
  subscribeDocumentVisibility,
} from "@/lib/document-visibility";
import { Link, useNavigate } from "@/router";
import { CollectionScreen } from "@/views/PlayRecordsView/CollectionScreen";
import {
  INITIAL_SHOWN_ENTRY_COUNT,
  PlayRecordsScreen,
} from "@/views/PlayRecordsView/PlayRecordsScreen";
import {
  createPlayRecordsLocationState,
  readPlayRecordsLocationState,
} from "@/views/play-records-location-state";

export function PlayRecordsView() {
  const { records, isArriving } = useArrivingPlayRecords();
  // 直前のプレイ画面の離脱は、この画面を描画したあとに保存されるので、保存へ追従する。
  const attempts = useSyncExternalStore(
    subscribePlayAttempts,
    readPlayAttemptsSnapshot,
  );
  const entries = useMemo(
    () => listCatalogPlayTimelineEntries(records, attempts),
    [records, attempts],
  );
  const [now, setNow] = useState(() => Date.now());
  const [datedEntries, setDatedEntries] = useState(entries);
  // 開いた時刻のままでは、開いた後に遊んだ分が、まだ来ていない時刻のものとして外れる。
  if (datedEntries !== entries) {
    setDatedEntries(entries);
    setNow(Date.now());
  }
  useEffect(
    () =>
      subscribeDocumentVisibility(() => {
        if (isDocumentVisible()) setNow(Date.now());
      }),
    [],
  );
  const navigate = useNavigate();
  const navigateHistory = useReactRouterNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const locationState = location.state;
  const [returnedPosition] = useState(() =>
    readPlayRecordsLocationState(locationState),
  );
  const [shownEntryCount, setShownEntryCount] = useState(
    returnedPosition?.shownEntryCount ?? INITIAL_SHOWN_ENTRY_COUNT,
  );
  // 描き足すたびに行の操作を作り直して全行を描き直さないよう、開くときに読む数は ref でも持つ。
  const shownEntryCountRef = useRef(shownEntryCount);

  useLayoutEffect(() => {
    if (returnedPosition !== null) {
      window.scrollTo(0, returnedPosition.scrollY);
    }
  }, [returnedPosition]);

  const changeShownEntryCount = useCallback((count: number) => {
    shownEntryCountRef.current = count;
    setShownEntryCount(count);
  }, []);

  const openEntry = useCallback(
    (entry: PlayTimelineEntry) => {
      navigateHistory(
        { pathname: location.pathname, search: location.search },
        {
          replace: true,
          state: createPlayRecordsLocationState(
            shownEntryCountRef.current,
            window.scrollY,
          ),
        },
      );
      const destination = findPlayTimelineEntryDestination(entry);
      if (destination.kind === "result") {
        navigate("/puzzles/:game/result/:recordId", {
          params: {
            game: destination.game.id,
            recordId: destination.record.id,
          },
        });
        return;
      }
      createGameNavigation(navigate, destination.game).openGameHome(
        destination.problemId,
      );
    },
    [navigate, navigateHistory, location.pathname, location.search],
  );

  return (
    <section className="mx-auto w-full max-w-5xl">
      <HomeBackLink />
      <header className="mt-1 mb-3">
        <h1 className="text-screen-title">記録</h1>
      </header>
      <Tabs
        value={searchParams.get("tab") === "history" ? "history" : "collection"}
        onValueChange={(value) =>
          setSearchParams(value === "history" ? { tab: "history" } : {}, {
            replace: true,
          })
        }
      >
        <div>
          <TabsList variant="flat">
            <TabsTrigger value="collection">コレクション</TabsTrigger>
            <TabsTrigger value="history">プレイ履歴</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="collection">
          {isArriving && records.length === 0 ? (
            <ArrivingRecordsNotice />
          ) : (
            <CollectionScreen records={records} now={now} />
          )}
        </TabsContent>
        <div className="max-w-3xl">
          <TabsContent value="history">
            {isArriving && entries.length === 0 ? (
              <ArrivingRecordsNotice />
            ) : (
              <PlayRecordsScreen
                newestFirstEntries={entries}
                now={now}
                describeEntry={describePlayTimelineEntry}
                onOpenEntry={openEntry}
                shownEntryCount={shownEntryCount}
                onShownEntryCountChange={changeShownEntryCount}
                emptyAction={<Link to="/">パズル選択へ</Link>}
                showHeading={false}
              />
            )}
          </TabsContent>
        </div>
      </Tabs>
    </section>
  );
}
