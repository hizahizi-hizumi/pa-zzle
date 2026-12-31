import { MenuIcon } from "lucide-react";
import { AppMenuItems } from "@/app/navigation/AppMenuItems";
import { HomeScreenGuideUnseenDot } from "@/app/navigation/HomeScreenGuideUnseenDot";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function AppMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="bare"
          size="icon"
          touchTarget="expanded"
          aria-label="メニュー"
          title="メニュー"
        >
          <MenuIcon className="size-4.5" aria-hidden="true" />
          <span className="absolute top-1.5 right-1.5">
            <HomeScreenGuideUnseenDot />
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <AppMenuItems />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
