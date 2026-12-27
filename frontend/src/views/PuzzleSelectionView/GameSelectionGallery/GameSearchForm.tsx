import { SearchIcon } from "lucide-react";
import type { Ref } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type GameSearchFormProps = {
  text: string;
  inputRef: Ref<HTMLInputElement>;
  onChange: (text: string) => void;
  onClose: () => void;
};

export function GameSearchForm({
  text,
  inputRef,
  onChange,
  onClose,
}: GameSearchFormProps) {
  return (
    <search className="game-selection__search">
      <form
        className="game-selection__search-form"
        onSubmit={(event) => {
          event.preventDefault();
          // キーボードを閉じて、棚の全体を見せる。
          event.currentTarget.querySelector("input")?.blur();
        }}
      >
        <SearchIcon
          aria-hidden="true"
          strokeWidth={1.75}
          className="size-5 flex-none"
        />
        <Input
          ref={inputRef}
          type="search"
          enterKeyHint="search"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          aria-label="パズルを探す"
          placeholder="パズルを探す"
          value={text}
          onChange={(event) => onChange(event.currentTarget.value)}
          onKeyDown={(event) => {
            // 変換中の Escape は、変換をやめる操作として受ける。
            if (event.key === "Escape" && !event.nativeEvent.isComposing)
              onClose();
          }}
        />
        <Button
          type="button"
          variant="bare"
          size="compact"
          touchTarget="expanded"
          onClick={onClose}
        >
          閉じる
        </Button>
      </form>
    </search>
  );
}
