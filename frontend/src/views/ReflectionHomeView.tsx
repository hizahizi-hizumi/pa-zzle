import { GameHomeScreen } from "@/app/game-home/GameHomeScreen";
import { useGameHome } from "@/app/game-home/game-home";
import { reflectionCatalogEntry } from "@/app/game-integration/reflection/reflection-catalog-entry";

export function ReflectionHomeView() {
  const { screenProps } = useGameHome(reflectionCatalogEntry);

  return <GameHomeScreen {...screenProps} />;
}
