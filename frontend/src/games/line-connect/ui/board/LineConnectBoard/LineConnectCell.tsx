import { TutorialCue } from "@/components/TutorialCue";

type LineConnectCellProps = {
  cell: number;
  name: string;
  disabled: boolean;
  isTabStop: boolean;
  marked: boolean;
  onPress: (cell: number) => void;
  onFocus: (cell: number) => void;
};

/** 読み上げとキーボードのための操作。指とマウスは盤面が直接受けるので、触れる面にはしない。 */
export function LineConnectCell({
  cell,
  name,
  disabled,
  isTabStop,
  marked,
  onPress,
  onFocus,
}: LineConnectCellProps) {
  return (
    <button
      type="button"
      aria-label={name}
      data-cell={cell}
      disabled={disabled}
      tabIndex={isTabStop ? 0 : -1}
      onFocus={() => onFocus(cell)}
      onClick={() => onPress(cell)}
      className="pointer-events-none relative min-h-0 min-w-0 rounded-[14%] outline-none focus-visible:z-10 focus-visible:outline-3 focus-visible:outline-solid focus-visible:outline-ring"
    >
      {marked ? (
        <span aria-hidden="true" className="absolute inset-[7%] rounded-[14%]">
          <TutorialCue kind="mark" recallId={null} ground="light" />
        </span>
      ) : null}
    </button>
  );
}
