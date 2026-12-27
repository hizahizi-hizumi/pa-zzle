// Generouted, changes to this file will be overridden
/* eslint-disable */

import { components, hooks, utils } from '@generouted/react-router/client'

export type Path =
  | `/`
  | `/about`
  | `/about/licenses`
  | `/puzzles/:game/how-to`
  | `/puzzles/:game/performance`
  | `/puzzles/:game/result/:recordId`
  | `/puzzles/:game/tutorial`
  | `/puzzles/bridges`
  | `/puzzles/bridges/play/:problemId`
  | `/puzzles/fleet-puzzle`
  | `/puzzles/fleet-puzzle/play/:problemId`
  | `/puzzles/fukumenzan`
  | `/puzzles/fukumenzan/play/:problemId`
  | `/puzzles/hakoiri-musume`
  | `/puzzles/hakoiri-musume/play/:problemId`
  | `/puzzles/hitofude-puzzle`
  | `/puzzles/hitofude-puzzle/play/:problemId`
  | `/puzzles/ice-floor-maze`
  | `/puzzles/ice-floor-maze/play/:problemId`
  | `/puzzles/kotoba-ate`
  | `/puzzles/kotoba-ate/play/:problemId`
  | `/puzzles/light-up`
  | `/puzzles/light-up/play/:problemId`
  | `/puzzles/line-connect`
  | `/puzzles/line-connect/play/:problemId`
  | `/puzzles/loop-puzzle`
  | `/puzzles/loop-puzzle/play/:problemId`
  | `/puzzles/magic-square`
  | `/puzzles/magic-square/play/:problemId`
  | `/puzzles/make-24`
  | `/puzzles/make-24/play/:problemId`
  | `/puzzles/minesweeper`
  | `/puzzles/minesweeper/play/:problemId`
  | `/puzzles/nanpure`
  | `/puzzles/nanpure/play/:problemId`
  | `/puzzles/number-snake`
  | `/puzzles/number-snake/play/:problemId`
  | `/puzzles/nurikabe`
  | `/puzzles/nurikabe/play/:problemId`
  | `/puzzles/packing-puzzle`
  | `/puzzles/packing-puzzle/play/:problemId`
  | `/puzzles/parking-jam`
  | `/puzzles/parking-jam/play/:problemId`
  | `/puzzles/pearl-loop`
  | `/puzzles/pearl-loop/play/:problemId`
  | `/puzzles/reflection`
  | `/puzzles/reflection/play/:problemId`
  | `/puzzles/shikaku`
  | `/puzzles/shikaku/play/:problemId`
  | `/puzzles/shuttle-parking`
  | `/puzzles/shuttle-parking/play/:problemId`
  | `/puzzles/skyscrapers`
  | `/puzzles/skyscrapers/play/:problemId`
  | `/puzzles/slide-puzzle`
  | `/puzzles/slide-puzzle/play/:problemId`
  | `/puzzles/solitaire`
  | `/puzzles/solitaire/play/:problemId`
  | `/puzzles/takuzu`
  | `/puzzles/takuzu/play/:problemId`
  | `/puzzles/tents`
  | `/puzzles/tents/play/:problemId`
  | `/puzzles/tsume-shogi`
  | `/puzzles/tsume-shogi/play/:problemId`
  | `/puzzles/water-sort`
  | `/puzzles/water-sort/play/:problemId`
  | `/records`
  | `/settings`
  | `/settings/order`
  | `/settings/random`
  | `/settings/sound`

export type Params = {
  '/puzzles/:game/how-to': { game: string }
  '/puzzles/:game/performance': { game: string }
  '/puzzles/:game/result/:recordId': { game: string; recordId: string }
  '/puzzles/:game/tutorial': { game: string }
  '/puzzles/bridges/play/:problemId': { problemId: string }
  '/puzzles/fleet-puzzle/play/:problemId': { problemId: string }
  '/puzzles/fukumenzan/play/:problemId': { problemId: string }
  '/puzzles/hakoiri-musume/play/:problemId': { problemId: string }
  '/puzzles/hitofude-puzzle/play/:problemId': { problemId: string }
  '/puzzles/ice-floor-maze/play/:problemId': { problemId: string }
  '/puzzles/kotoba-ate/play/:problemId': { problemId: string }
  '/puzzles/light-up/play/:problemId': { problemId: string }
  '/puzzles/line-connect/play/:problemId': { problemId: string }
  '/puzzles/loop-puzzle/play/:problemId': { problemId: string }
  '/puzzles/magic-square/play/:problemId': { problemId: string }
  '/puzzles/make-24/play/:problemId': { problemId: string }
  '/puzzles/minesweeper/play/:problemId': { problemId: string }
  '/puzzles/nanpure/play/:problemId': { problemId: string }
  '/puzzles/number-snake/play/:problemId': { problemId: string }
  '/puzzles/nurikabe/play/:problemId': { problemId: string }
  '/puzzles/packing-puzzle/play/:problemId': { problemId: string }
  '/puzzles/parking-jam/play/:problemId': { problemId: string }
  '/puzzles/pearl-loop/play/:problemId': { problemId: string }
  '/puzzles/reflection/play/:problemId': { problemId: string }
  '/puzzles/shikaku/play/:problemId': { problemId: string }
  '/puzzles/shuttle-parking/play/:problemId': { problemId: string }
  '/puzzles/skyscrapers/play/:problemId': { problemId: string }
  '/puzzles/slide-puzzle/play/:problemId': { problemId: string }
  '/puzzles/solitaire/play/:problemId': { problemId: string }
  '/puzzles/takuzu/play/:problemId': { problemId: string }
  '/puzzles/tents/play/:problemId': { problemId: string }
  '/puzzles/tsume-shogi/play/:problemId': { problemId: string }
  '/puzzles/water-sort/play/:problemId': { problemId: string }
}

export type ModalPath = never

export const { Link, Navigate } = components<Path, Params>()
export const { useModals, useNavigate, useParams } = hooks<Path, Params, ModalPath>()
export const { redirect } = utils<Path, Params>()
