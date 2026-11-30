# Keiko: product brief

SDLC phase 1 (Analysis) artifact. Distilled from Calvin's vault note
(2026-11-29). The PRD (phase 2) builds from this.

## Problem
Students at the Centre Lamarre dojo have to memorize technique names (in Japanese,
with English and French), the dojo-kun and kata sequences for each belt grading.
Existing apps (dojoHUB, "Kyokushin: Belt Requirements", a free KWF-based belt app)
offer videos and static syllabi. A brief search found none with spaced repetition,
and none follow the Centre Lamarre syllabus. (Not proof none exists.)

## Users
The dojo's students, white belt upward. Calvin is the owner and content author, not
the primary user.

## Outcome
A Duolingo-style app: short lessons, SRS review, progress by belt. A user starts at
white belt and graduates to the next belt after finishing all its modules and passing
its exam.

## Decided
- Syllabus: Centre Lamarre. Content comes from Calvin's own notes, never copied from
  other apps or organizations.
- Belt order: White, Orange, Blue, Yellow, Green, Brown, Shodan. One belt at a time.
- Release 1: white belt only, including graduation into orange. Vocabulary and dojo-kun
  first, kata after.
- Kata are ordered-step quizzes, not flashcards or video.
- Platforms: a web app and a native iOS app in one monorepo (`web/`, `ios/`), sharing
  content and specs.
- Repo: public at github.com/vezril/keiko.
- A coding agent builds; Calvin reviews milestones and supplies content.

## Open
1. Exam format: quiz, ordered kata steps, or mixed; pass mark; retakes; tie-in with SRS.
2. The white belt breakdown (not in the vault). Calvin supplies it.
3. Since the repo is public: is the Centre Lamarre syllabus content fine to publish, or
   should content live outside the repo?

## Source content
The owner's private notes (belt requirements, kata, stances, vocabulary, dojo-kun).
Agents read them locally; paths are not recorded in this public repo.

## Biggest risk
Over-ambition: all belts and all kata at once. Mitigation: white belt end to end first.
