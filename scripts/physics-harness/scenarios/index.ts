import type { Scenario } from '../harness'
import { coastDown } from './coast-down'
import { headOnCollision } from './head-on-collision'
import { barrierPinEscape } from './barrier-pin-escape'
import { cornerHold } from './corner-hold'
import { wrongWayAi } from './wrong-way-ai'
import { fullAiLap } from './full-ai-lap'

export const scenarios: Scenario[] = [
  coastDown,
  headOnCollision,
  barrierPinEscape,
  cornerHold,
  wrongWayAi,
  fullAiLap
]
