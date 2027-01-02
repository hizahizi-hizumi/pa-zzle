// Generouted, changes to this file will be overridden
/* eslint-disable */

import { components, hooks, utils } from '@generouted/react-router/client'

export type Path =
  | `/`
  | `/about`
  | `/about/licenses`
  | `/puzzles/:game`
  | `/puzzles/:game/how-to`
  | `/puzzles/:game/performance`
  | `/puzzles/:game/play/:problemId`
  | `/puzzles/:game/result/:recordId`
  | `/puzzles/:game/tutorial`
  | `/records`
  | `/settings`
  | `/settings/home-screen`
  | `/settings/order`
  | `/settings/random`
  | `/settings/sound`

export type Params = {
  '/puzzles/:game': { game: string }
  '/puzzles/:game/how-to': { game: string }
  '/puzzles/:game/performance': { game: string }
  '/puzzles/:game/play/:problemId': { game: string; problemId: string }
  '/puzzles/:game/result/:recordId': { game: string; recordId: string }
  '/puzzles/:game/tutorial': { game: string }
}

export type ModalPath = never

export const { Link, Navigate } = components<Path, Params>()
export const { useModals, useNavigate, useParams } = hooks<Path, Params, ModalPath>()
export const { redirect } = utils<Path, Params>()
