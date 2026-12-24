import type { ComponentType } from "react";
import type { HowToPlayDialogControl } from "@/components/HowToPlayDialog";
import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import { BridgesHowToPlayDialog } from "@/games/bridges/ui/BridgesHowToPlayDialog";
import { BridgesTutorial } from "@/games/bridges/ui/BridgesTutorial";
import { FleetPuzzleHowToPlayDialog } from "@/games/fleet-puzzle/ui/FleetPuzzleHowToPlayDialog";
import { FleetPuzzleTutorial } from "@/games/fleet-puzzle/ui/FleetPuzzleTutorial";
import { FukumenzanHowToPlayDialog } from "@/games/fukumenzan/ui/FukumenzanHowToPlayDialog";
import { FukumenzanTutorial } from "@/games/fukumenzan/ui/FukumenzanTutorial";
import { HakoiriMusumeHowToPlayDialog } from "@/games/hakoiri-musume/ui/HakoiriMusumeHowToPlayDialog";
import { HakoiriMusumeTutorial } from "@/games/hakoiri-musume/ui/HakoiriMusumeTutorial";
import { HitofudePuzzleHowToPlayDialog } from "@/games/hitofude-puzzle/ui/HitofudePuzzleHowToPlayDialog";
import { HitofudePuzzleTutorial } from "@/games/hitofude-puzzle/ui/HitofudePuzzleTutorial";
import { IceFloorMazeHowToPlayDialog } from "@/games/ice-floor-maze/ui/IceFloorMazeHowToPlayDialog";
import { IceFloorMazeTutorial } from "@/games/ice-floor-maze/ui/IceFloorMazeTutorial";
import { KotobaAteHowToPlayDialog } from "@/games/kotoba-ate/ui/KotobaAteHowToPlayDialog";
import { KotobaAteTutorial } from "@/games/kotoba-ate/ui/KotobaAteTutorial";
import { LightUpHowToPlayDialog } from "@/games/light-up/ui/LightUpHowToPlayDialog";
import { LightUpTutorial } from "@/games/light-up/ui/LightUpTutorial";
import { LineConnectHowToPlayDialog } from "@/games/line-connect/ui/LineConnectHowToPlayDialog";
import { LineConnectTutorial } from "@/games/line-connect/ui/LineConnectTutorial";
import { LoopPuzzleHowToPlayDialog } from "@/games/loop-puzzle/ui/LoopPuzzleHowToPlayDialog";
import { LoopPuzzleTutorial } from "@/games/loop-puzzle/ui/LoopPuzzleTutorial";
import { MagicSquareHowToPlayDialog } from "@/games/magic-square/ui/MagicSquareHowToPlayDialog";
import { MagicSquareTutorial } from "@/games/magic-square/ui/MagicSquareTutorial";
import { Make24HowToPlayDialog } from "@/games/make-24/ui/Make24HowToPlayDialog";
import { Make24Tutorial } from "@/games/make-24/ui/Make24Tutorial";
import { MinesweeperHowToPlayDialog } from "@/games/minesweeper/ui/MinesweeperHowToPlayDialog";
import { MinesweeperTutorial } from "@/games/minesweeper/ui/MinesweeperTutorial";
import { NanpureHowToPlayDialog } from "@/games/nanpure/ui/NanpureHowToPlayDialog";
import { NanpureTutorial } from "@/games/nanpure/ui/NanpureTutorial";
import { NumberSnakeHowToPlayDialog } from "@/games/number-snake/ui/NumberSnakeHowToPlayDialog";
import { NumberSnakeTutorial } from "@/games/number-snake/ui/NumberSnakeTutorial";
import { NurikabeHowToPlayDialog } from "@/games/nurikabe/ui/NurikabeHowToPlayDialog";
import { NurikabeTutorial } from "@/games/nurikabe/ui/NurikabeTutorial";
import { PackingPuzzleHowToPlayDialog } from "@/games/packing-puzzle/ui/PackingPuzzleHowToPlayDialog";
import { PackingPuzzleTutorial } from "@/games/packing-puzzle/ui/PackingPuzzleTutorial";
import { ParkingJamHowToPlayDialog } from "@/games/parking-jam/ui/ParkingJamHowToPlayDialog";
import { ParkingJamTutorial } from "@/games/parking-jam/ui/ParkingJamTutorial";
import { PearlLoopHowToPlayDialog } from "@/games/pearl-loop/ui/PearlLoopHowToPlayDialog";
import { PearlLoopTutorial } from "@/games/pearl-loop/ui/PearlLoopTutorial";
import { ReflectionHowToPlayDialog } from "@/games/reflection/ui/ReflectionHowToPlayDialog";
import { ReflectionTutorial } from "@/games/reflection/ui/ReflectionTutorial";
import { ShikakuHowToPlayDialog } from "@/games/shikaku/ui/ShikakuHowToPlayDialog";
import { ShikakuTutorial } from "@/games/shikaku/ui/ShikakuTutorial";
import { ShuttleParkingHowToPlayDialog } from "@/games/shuttle-parking/ui/ShuttleParkingHowToPlayDialog";
import { ShuttleParkingTutorial } from "@/games/shuttle-parking/ui/ShuttleParkingTutorial";
import { SkyscrapersHowToPlayDialog } from "@/games/skyscrapers/ui/SkyscrapersHowToPlayDialog";
import { SkyscrapersTutorial } from "@/games/skyscrapers/ui/SkyscrapersTutorial";
import { SlidePuzzleHowToPlayDialog } from "@/games/slide-puzzle/ui/SlidePuzzleHowToPlayDialog";
import { SlidePuzzleTutorial } from "@/games/slide-puzzle/ui/SlidePuzzleTutorial";
import { SolitaireHowToPlayDialog } from "@/games/solitaire/ui/SolitaireHowToPlayDialog";
import { SolitaireTutorial } from "@/games/solitaire/ui/SolitaireTutorial";
import { TakuzuHowToPlayDialog } from "@/games/takuzu/ui/TakuzuHowToPlayDialog";
import { TakuzuTutorial } from "@/games/takuzu/ui/TakuzuTutorial";
import { TentsHowToPlayDialog } from "@/games/tents/ui/TentsHowToPlayDialog";
import { TentsTutorial } from "@/games/tents/ui/TentsTutorial";
import { TsumeShogiHowToPlayDialog } from "@/games/tsume-shogi/ui/TsumeShogiHowToPlayDialog";
import { TsumeShogiTutorial } from "@/games/tsume-shogi/ui/TsumeShogiTutorial";
import { WaterSortHowToPlayDialog } from "@/games/water-sort/ui/WaterSortHowToPlayDialog";
import { WaterSortTutorial } from "@/games/water-sort/ui/WaterSortTutorial";

type GuideControl = { open: boolean; onClose: () => void };
type TutorialControl = GuideControl & { playStart?: TutorialPlayStart };
type GuideComponents = {
  HowToPlay: ComponentType<HowToPlayDialogControl>;
  Tutorial: ComponentType<TutorialControl>;
};

const guides: Record<string, GuideComponents> = {
  bridges: { HowToPlay: BridgesHowToPlayDialog, Tutorial: BridgesTutorial },
  "fleet-puzzle": {
    HowToPlay: FleetPuzzleHowToPlayDialog,
    Tutorial: FleetPuzzleTutorial,
  },
  fukumenzan: {
    HowToPlay: FukumenzanHowToPlayDialog,
    Tutorial: FukumenzanTutorial,
  },
  "hakoiri-musume": {
    HowToPlay: HakoiriMusumeHowToPlayDialog,
    Tutorial: HakoiriMusumeTutorial,
  },
  "hitofude-puzzle": {
    HowToPlay: HitofudePuzzleHowToPlayDialog,
    Tutorial: HitofudePuzzleTutorial,
  },
  "ice-floor-maze": {
    HowToPlay: IceFloorMazeHowToPlayDialog,
    Tutorial: IceFloorMazeTutorial,
  },
  "kotoba-ate": {
    HowToPlay: KotobaAteHowToPlayDialog,
    Tutorial: KotobaAteTutorial,
  },
  "light-up": { HowToPlay: LightUpHowToPlayDialog, Tutorial: LightUpTutorial },
  "line-connect": {
    HowToPlay: LineConnectHowToPlayDialog,
    Tutorial: LineConnectTutorial,
  },
  "loop-puzzle": {
    HowToPlay: LoopPuzzleHowToPlayDialog,
    Tutorial: LoopPuzzleTutorial,
  },
  "magic-square": {
    HowToPlay: MagicSquareHowToPlayDialog,
    Tutorial: MagicSquareTutorial,
  },
  "make-24": { HowToPlay: Make24HowToPlayDialog, Tutorial: Make24Tutorial },
  minesweeper: {
    HowToPlay: MinesweeperHowToPlayDialog,
    Tutorial: MinesweeperTutorial,
  },
  nanpure: { HowToPlay: NanpureHowToPlayDialog, Tutorial: NanpureTutorial },
  "number-snake": {
    HowToPlay: NumberSnakeHowToPlayDialog,
    Tutorial: NumberSnakeTutorial,
  },
  nurikabe: { HowToPlay: NurikabeHowToPlayDialog, Tutorial: NurikabeTutorial },
  "packing-puzzle": {
    HowToPlay: PackingPuzzleHowToPlayDialog,
    Tutorial: PackingPuzzleTutorial,
  },
  "parking-jam": {
    HowToPlay: ParkingJamHowToPlayDialog,
    Tutorial: ParkingJamTutorial,
  },
  "pearl-loop": {
    HowToPlay: PearlLoopHowToPlayDialog,
    Tutorial: PearlLoopTutorial,
  },
  reflection: {
    HowToPlay: ReflectionHowToPlayDialog,
    Tutorial: ReflectionTutorial,
  },
  shikaku: { HowToPlay: ShikakuHowToPlayDialog, Tutorial: ShikakuTutorial },
  solitaire: {
    HowToPlay: SolitaireHowToPlayDialog,
    Tutorial: SolitaireTutorial,
  },
  "shuttle-parking": {
    HowToPlay: ShuttleParkingHowToPlayDialog,
    Tutorial: ShuttleParkingTutorial,
  },
  skyscrapers: {
    HowToPlay: SkyscrapersHowToPlayDialog,
    Tutorial: SkyscrapersTutorial,
  },
  "slide-puzzle": {
    HowToPlay: SlidePuzzleHowToPlayDialog,
    Tutorial: SlidePuzzleTutorial,
  },
  takuzu: { HowToPlay: TakuzuHowToPlayDialog, Tutorial: TakuzuTutorial },
  tents: { HowToPlay: TentsHowToPlayDialog, Tutorial: TentsTutorial },
  "tsume-shogi": {
    HowToPlay: TsumeShogiHowToPlayDialog,
    Tutorial: TsumeShogiTutorial,
  },
  "water-sort": {
    HowToPlay: WaterSortHowToPlayDialog,
    Tutorial: WaterSortTutorial,
  },
};

export function findGameGuide(gameId: string): GuideComponents | undefined {
  return guides[gameId];
}
