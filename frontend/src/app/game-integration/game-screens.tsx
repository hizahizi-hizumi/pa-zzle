import type { ProblemId } from "@pa-zzle/shared/problem-id";
import type { ComponentType, ReactNode } from "react";
import { PlayableBridges } from "@/app/game-integration/bridges/PlayableBridges";
import { PlayableFleetPuzzle } from "@/app/game-integration/fleet-puzzle/PlayableFleetPuzzle";
import { PlayableFukumenzan } from "@/app/game-integration/fukumenzan/PlayableFukumenzan";
import { PlayableHakoiriMusume } from "@/app/game-integration/hakoiri-musume/PlayableHakoiriMusume";
import { PlayableHitofudePuzzle } from "@/app/game-integration/hitofude-puzzle/PlayableHitofudePuzzle";
import { PlayableIceFloorMaze } from "@/app/game-integration/ice-floor-maze/PlayableIceFloorMaze";
import { PlayableKotobaAte } from "@/app/game-integration/kotoba-ate/PlayableKotobaAte";
import { PlayableLightUp } from "@/app/game-integration/light-up/PlayableLightUp";
import { PlayableLightsOff } from "@/app/game-integration/lights-off/PlayableLightsOff";
import { PlayableLineConnect } from "@/app/game-integration/line-connect/PlayableLineConnect";
import { PlayableLoopPuzzle } from "@/app/game-integration/loop-puzzle/PlayableLoopPuzzle";
import { PlayableMagicSquare } from "@/app/game-integration/magic-square/PlayableMagicSquare";
import { PlayableMake24 } from "@/app/game-integration/make-24/PlayableMake24";
import { PlayableMinesweeper } from "@/app/game-integration/minesweeper/PlayableMinesweeper";
import { PlayableNanpure } from "@/app/game-integration/nanpure/PlayableNanpure";
import { PlayableNumberSnake } from "@/app/game-integration/number-snake/PlayableNumberSnake";
import { PlayableNurikabe } from "@/app/game-integration/nurikabe/PlayableNurikabe";
import { PlayablePackingPuzzle } from "@/app/game-integration/packing-puzzle/PlayablePackingPuzzle";
import { PlayableParkingJam } from "@/app/game-integration/parking-jam/PlayableParkingJam";
import { PlayablePearlLoop } from "@/app/game-integration/pearl-loop/PlayablePearlLoop";
import { PlayableReflection } from "@/app/game-integration/reflection/PlayableReflection";
import { PlayableShikaku } from "@/app/game-integration/shikaku/PlayableShikaku";
import { PlayableShuttleParking } from "@/app/game-integration/shuttle-parking/PlayableShuttleParking";
import { PlayableSkyscrapers } from "@/app/game-integration/skyscrapers/PlayableSkyscrapers";
import { PlayableSlidePuzzle } from "@/app/game-integration/slide-puzzle/PlayableSlidePuzzle";
import { PlayableSolitaire } from "@/app/game-integration/solitaire/PlayableSolitaire";
import { PlayableTakuzu } from "@/app/game-integration/takuzu/PlayableTakuzu";
import { PlayableTents } from "@/app/game-integration/tents/PlayableTents";
import { PlayableTsumeShogi } from "@/app/game-integration/tsume-shogi/PlayableTsumeShogi";
import { TsumeShogiProblemPoolGate } from "@/app/game-integration/tsume-shogi/TsumeShogiProblemPoolGate";
import { PlayableWadoKaichin } from "@/app/game-integration/wado-kaichin/PlayableWadoKaichin";
import { WadoKaichinDictionaryGate } from "@/app/game-integration/wado-kaichin/WadoKaichinDictionaryGate";
import { PlayableWaterSort } from "@/app/game-integration/water-sort/PlayableWaterSort";
import type { HowToPlayDialogControl } from "@/components/how-to-play-dialog-control";
import type { TutorialPlayStart } from "@/components/TutorialOverlay";
import { BridgesHowToPlayDialog } from "@/games/bridges/ui/BridgesHowToPlayDialog";
import { BridgesTutorial } from "@/games/bridges/ui/BridgesTutorial";
import type { DifficultyLevel } from "@/games/difficulty";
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
import { LightsOffHowToPlayDialog } from "@/games/lights-off/ui/LightsOffHowToPlayDialog";
import { LightsOffTutorial } from "@/games/lights-off/ui/LightsOffTutorial";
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
import { WadoKaichinHowToPlayDialog } from "@/games/wado-kaichin/ui/WadoKaichinHowToPlayDialog";
import { WadoKaichinTutorial } from "@/games/wado-kaichin/ui/WadoKaichinTutorial";
import { WaterSortHowToPlayDialog } from "@/games/water-sort/ui/WaterSortHowToPlayDialog";
import { WaterSortTutorial } from "@/games/water-sort/ui/WaterSortTutorial";

type GuideControl = { open: boolean; onClose: () => void };
type TutorialControl = GuideControl & { playStart?: TutorialPlayStart };
type PlayTarget = { difficulty: DifficultyLevel; problemId: ProblemId };
type GameScreens = {
  Play: ComponentType<PlayTarget>;
  /** 遊ぶのに要るデータを読み込むまで、プレイ画面の代わりに読み込みの様子を見せる。 */
  PlayDataGate?: ComponentType<{ children: ReactNode }>;
  HowToPlay: ComponentType<HowToPlayDialogControl>;
  Tutorial: ComponentType<TutorialControl>;
};

const gameScreens: Record<string, GameScreens> = {
  bridges: {
    Play: PlayableBridges,
    HowToPlay: BridgesHowToPlayDialog,
    Tutorial: BridgesTutorial,
  },
  "fleet-puzzle": {
    Play: PlayableFleetPuzzle,
    HowToPlay: FleetPuzzleHowToPlayDialog,
    Tutorial: FleetPuzzleTutorial,
  },
  fukumenzan: {
    Play: PlayableFukumenzan,
    HowToPlay: FukumenzanHowToPlayDialog,
    Tutorial: FukumenzanTutorial,
  },
  "hakoiri-musume": {
    Play: PlayableHakoiriMusume,
    HowToPlay: HakoiriMusumeHowToPlayDialog,
    Tutorial: HakoiriMusumeTutorial,
  },
  "hitofude-puzzle": {
    Play: PlayableHitofudePuzzle,
    HowToPlay: HitofudePuzzleHowToPlayDialog,
    Tutorial: HitofudePuzzleTutorial,
  },
  "ice-floor-maze": {
    Play: PlayableIceFloorMaze,
    HowToPlay: IceFloorMazeHowToPlayDialog,
    Tutorial: IceFloorMazeTutorial,
  },
  "kotoba-ate": {
    Play: PlayableKotobaAte,
    HowToPlay: KotobaAteHowToPlayDialog,
    Tutorial: KotobaAteTutorial,
  },
  "light-up": {
    Play: PlayableLightUp,
    HowToPlay: LightUpHowToPlayDialog,
    Tutorial: LightUpTutorial,
  },
  "lights-off": {
    Play: PlayableLightsOff,
    HowToPlay: LightsOffHowToPlayDialog,
    Tutorial: LightsOffTutorial,
  },
  "line-connect": {
    Play: PlayableLineConnect,
    HowToPlay: LineConnectHowToPlayDialog,
    Tutorial: LineConnectTutorial,
  },
  "loop-puzzle": {
    Play: PlayableLoopPuzzle,
    HowToPlay: LoopPuzzleHowToPlayDialog,
    Tutorial: LoopPuzzleTutorial,
  },
  "magic-square": {
    Play: PlayableMagicSquare,
    HowToPlay: MagicSquareHowToPlayDialog,
    Tutorial: MagicSquareTutorial,
  },
  "make-24": {
    Play: PlayableMake24,
    HowToPlay: Make24HowToPlayDialog,
    Tutorial: Make24Tutorial,
  },
  minesweeper: {
    Play: PlayableMinesweeper,
    HowToPlay: MinesweeperHowToPlayDialog,
    Tutorial: MinesweeperTutorial,
  },
  nanpure: {
    Play: PlayableNanpure,
    HowToPlay: NanpureHowToPlayDialog,
    Tutorial: NanpureTutorial,
  },
  "number-snake": {
    Play: PlayableNumberSnake,
    HowToPlay: NumberSnakeHowToPlayDialog,
    Tutorial: NumberSnakeTutorial,
  },
  nurikabe: {
    Play: PlayableNurikabe,
    HowToPlay: NurikabeHowToPlayDialog,
    Tutorial: NurikabeTutorial,
  },
  "packing-puzzle": {
    Play: PlayablePackingPuzzle,
    HowToPlay: PackingPuzzleHowToPlayDialog,
    Tutorial: PackingPuzzleTutorial,
  },
  "parking-jam": {
    Play: PlayableParkingJam,
    HowToPlay: ParkingJamHowToPlayDialog,
    Tutorial: ParkingJamTutorial,
  },
  "pearl-loop": {
    Play: PlayablePearlLoop,
    HowToPlay: PearlLoopHowToPlayDialog,
    Tutorial: PearlLoopTutorial,
  },
  reflection: {
    Play: PlayableReflection,
    HowToPlay: ReflectionHowToPlayDialog,
    Tutorial: ReflectionTutorial,
  },
  shikaku: {
    Play: PlayableShikaku,
    HowToPlay: ShikakuHowToPlayDialog,
    Tutorial: ShikakuTutorial,
  },
  solitaire: {
    Play: PlayableSolitaire,
    HowToPlay: SolitaireHowToPlayDialog,
    Tutorial: SolitaireTutorial,
  },
  "shuttle-parking": {
    Play: PlayableShuttleParking,
    HowToPlay: ShuttleParkingHowToPlayDialog,
    Tutorial: ShuttleParkingTutorial,
  },
  skyscrapers: {
    Play: PlayableSkyscrapers,
    HowToPlay: SkyscrapersHowToPlayDialog,
    Tutorial: SkyscrapersTutorial,
  },
  "slide-puzzle": {
    Play: PlayableSlidePuzzle,
    HowToPlay: SlidePuzzleHowToPlayDialog,
    Tutorial: SlidePuzzleTutorial,
  },
  takuzu: {
    Play: PlayableTakuzu,
    HowToPlay: TakuzuHowToPlayDialog,
    Tutorial: TakuzuTutorial,
  },
  tents: {
    Play: PlayableTents,
    HowToPlay: TentsHowToPlayDialog,
    Tutorial: TentsTutorial,
  },
  "tsume-shogi": {
    Play: PlayableTsumeShogi,
    PlayDataGate: TsumeShogiProblemPoolGate,
    HowToPlay: TsumeShogiHowToPlayDialog,
    Tutorial: TsumeShogiTutorial,
  },
  "wado-kaichin": {
    Play: PlayableWadoKaichin,
    PlayDataGate: WadoKaichinDictionaryGate,
    HowToPlay: WadoKaichinHowToPlayDialog,
    Tutorial: WadoKaichinTutorial,
  },
  "water-sort": {
    Play: PlayableWaterSort,
    HowToPlay: WaterSortHowToPlayDialog,
    Tutorial: WaterSortTutorial,
  },
};

export function findGameScreens(gameId: string): GameScreens | undefined {
  return gameScreens[gameId];
}
