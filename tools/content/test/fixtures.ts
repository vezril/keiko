/**
 * Test-facing re-export of the fixture family.
 *
 * The definitions live in `src/fixtures.ts` so that the `fixtures` CLI command
 * and these tests build the same trees: a fixture that drifted from the one
 * the web suite loads would make both suites lie.
 */

export {
  baseFixture,
  collectIds,
  DISABLED_EXAM,
  dojoKunLine,
  ENABLED_EXAM,
  examFixture,
  FIXTURES,
  kataFixture,
  kataStep,
  SRS_OK,
  twoBeltFixture,
  vocab,
  writeFixture,
  type FixtureSpec,
} from '../src/fixtures.ts'
