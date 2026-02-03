# LLM Annotation Pipeline

This document explains how we transform raw book text into interactive chess explanations with clickable board visualizations and modernized text.

## Pipeline Overview

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                           DETERMINISTIC LAYER                               │
│                        (Scripts - No LLM Calls)                             │
│                                                                             │
│  ┌──────────────┐     ┌──────────────────┐     ┌──────────────────────┐    │
│  │   Book HTML  │────►│  parse-gameX.ts  │────►│   game-XX.json       │    │
│  │ (OEBPS/*.html)     │  Extract text    │     │   (basic structure)  │    │
│  └──────────────┘     └──────────────────┘     └──────────┬───────────┘    │
│                                                           │                 │
│                       ┌──────────────────┐                │                 │
│                       │ codexAnnotator.ts │◄───────────────┘                │
│                       │ Pattern matching │                                  │
│                       │ Clickable regions│                                  │
│                       └────────┬─────────┘                                  │
│                                │                                            │
│                                ▼                                            │
│                       ┌──────────────────┐                                  │
│                       │   game-XX.json   │                                  │
│                       │ (with segments)  │                                  │
│                       └────────┬─────────┘                                  │
└────────────────────────────────┼────────────────────────────────────────────┘
                                 │
                                 ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              LLM LAYER                                      │
│                   (Task Agents in Conversation)                             │
│                                                                             │
│                       ┌──────────────────┐                                  │
│                       │   Task Agent     │                                  │
│                       │  (Claude Sonnet) │                                  │
│                       │                  │                                  │
│                       │ 1. Read JSON     │                                  │
│                       │ 2. Generate text │                                  │
│                       │ 3. Write JSON    │                                  │
│                       └────────┬─────────┘                                  │
│                                │                                            │
│                                ▼                                            │
│                       ┌──────────────────┐                                  │
│                       │   game-XX.json   │                                  │
│                       │ (with claude/    │                                  │
│                       │  codex fields)   │                                  │
│                       └──────────────────┘                                  │
└─────────────────────────────────────────────────────────────────────────────┘
```

## Deterministic Components

### 1. Parser Script (`parse-gameX.ts`)

**Purpose:** Extract raw text from book HTML and create basic game structure.

**What it does:**
- Reads HTML files from `book/epub_extracted/OEBPS/`
- Identifies centered paragraphs as move markers ("1 e4", "2 Nf3", etc.)
- Extracts explanation paragraphs for each move
- Normalizes text (fix mojibake, convert italics to asterisks)
- Computes FEN positions using chess.js
- Applies basic find/replace modernization rules

**Key outputs per move:**
- `original` - Raw book text (with italics as `*asterisks*`)
- `modern` - Basic modernization (find/replace only, NOT LLM)
- `source.paragraphs` - Array of paragraphs for LLM annotation
- `source.hash` - SHA1 hash for caching

**What it does NOT do:**
- Call any LLM API
- Generate truly simplified text
- Create clickable segments

**Run with:**
```bash
cd app && npx tsx scripts/parse-game1.ts
```

### 2. Codex Annotator (`lib/codexAnnotator.ts`)

**Purpose:** Create clickable segments with board visualizations using pattern matching.

**What it does:**
- Uses regex to find move references (e.g., "2...Nc6", "5 d4")
- Uses regex to find square references (e.g., "e5", "d4")
- Splits paragraphs into segments: `text` (plain) and `clickable` (with board)
- Computes FEN positions for each reference using chess.js
- Generates highlights and arrows based on context heuristics
- Populates `codex` field (simplified version of original, NOT LLM-generated)

**Key algorithms:**
1. **Move reference detection** - Regex matches patterns like "5...exd4"
2. **Bare SAN inference** - Infers move numbers from context
3. **Variation chaining** - Tracks position through multiple moves in a variation
4. **Context-aware arrows** - Uses surrounding text to decide what to highlight

**Important:** Despite the name "Codex", this is NOT an LLM! It's deterministic pattern matching. The `codex` field it produces is just a cleaned-up version of the original text (normalizing SAN spacing like "N c3" → "Nc3").

**Run with:**
```bash
cd app && npx tsx scripts/deterministic/annotate-game-codex.ts 1 --mode overwrite
```

## LLM Layer (Task Agents)

### Why Task Agents?

The deterministic layer cannot:
- Simplify archaic language to 5th-grade reading level
- Understand semantic meaning for rich annotations
- Make judgment calls about what's pedagogically valuable

Task agents provide LLM capabilities without requiring API keys in scripts.

### Workflow

1. **User requests annotation** in conversation:
   ```
   Generate Claude annotations for moves 1-4 of Game 1
   ```

2. **Orchestrator spawns Task agents** with Claude Sonnet model

3. **Task agent workflow:**
   - Read `game-01.json`
   - For each move in the assigned batch:
     - Extract `source.paragraphs` (original text)
     - Generate simplified `claude` field text
     - Optionally improve `codex` field
     - Preserve existing `board` visualizations from codexAnnotator
   - Write updated segments back to JSON

4. **Result:** JSON now has proper LLM-generated text

### Prompt Template

Task agents follow the prompt in `claude-annotation.md`:
- Generate 5th-grade reading level text
- Preserve all chess content
- Single-pass: generate both text AND board annotations together
- Medium link density by default

### What Gets LLM-Generated

| Field | Generated By | Purpose |
|-------|-------------|---------|
| `original` | Parser (deterministic) | Book text as-is |
| `modern` | Parser (deterministic) | Basic find/replace |
| `codex` | codexAnnotator (deterministic) | Cleaned original |
| `claude` | Task agent (LLM) | Truly simplified text |

## Text Style Toggle

The UI supports three text styles:
- **Original** - Raw book text
- **Codex** - Pattern-matched cleanup
- **Claude** - LLM-simplified

User toggles between these in the explanation panel.

## Why No API Keys in Scripts?

1. **Security** - No credentials in repo
2. **Cost control** - LLM calls are visible/auditable
3. **Flexibility** - Use conversation context for better results
4. **Reusability** - Scripts work on any machine without API setup

## File Reference

| File | Type | Purpose |
|------|------|---------|
| `scripts/parse-game1.ts` | Deterministic | Extract text from Game 1 HTML |
| `scripts/parse-game2.ts` | Deterministic | Extract text from Game 2 HTML |
| `scripts/deterministic/lib/codexAnnotator.ts` | Deterministic | Create clickable segments |
| `scripts/deterministic/annotate-game-codex.ts` | Deterministic | CLI for codex annotator |
| `claude-annotation.md` | Documentation | Task agent prompt and guidelines |

## Common Mistakes to Avoid

### ❌ Creating move-specific scripts
```
scripts/populate-claude-moves-1-4.ts  ← WRONG
scripts/update-move1-annotations.ts  ← WRONG
```
The goal is generic scripts that work for any game/move.

### ❌ Adding API calls to parser scripts
```typescript
// In parse-game1.ts
import Anthropic from '@anthropic-ai/sdk';  ← WRONG
```
LLM work happens via Task agents, not API calls.

### ❌ Confusing "codex" with LLM
The `codexAnnotator.ts` is deterministic pattern matching, not an LLM. The name is a historical artifact.

## Adding a New Game

1. **Parse the game** (deterministic):
   ```bash
   npx tsx scripts/parse-gameX.ts
   ```

2. **Run codex annotator** (deterministic):
   ```bash
   npx tsx scripts/deterministic/annotate-game-codex.ts X --mode overwrite
   ```

3. **Generate LLM annotations** (in conversation):
   ```
   Generate Claude annotations for all moves of Game X
   ```

## Caching and Incremental Updates

The `source.hash` field enables smart caching:
- If source text hasn't changed, preserve existing annotations
- Use `--mode fill-missing` to only annotate moves without segments
- Use `--mode overwrite` to regenerate all segments

When spawning Task agents for re-annotation, specify whether to overwrite or skip existing `claude` fields.

