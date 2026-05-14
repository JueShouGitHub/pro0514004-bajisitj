import React, { useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

// ─── Config ───────────────────────────────────────────────────────────────────
const COLS = 7, ROWS = 7, CELL = 44, GAP = 3;
const GEMS = ['🍎', '🍊', '🍋', '🫐', '💜', '❤️'];

// ─── Helpers ──────────────────────────────────────────────────────────────────
type Grid = string[][];

const randGem = () => GEMS[Math.floor(Math.random() * GEMS.length)];

const makeGrid = (): Grid => {
  let g: Grid;
  do {
    g = Array.from({ length: ROWS }, () => Array.from({ length: COLS }, randGem));
  } while (findMatches(g).size === 0 || !hasValidMoves(g));
  return g;
};

const findMatches = (g: Grid): Set<string> => {
  const matched = new Set<string>();
  // Horizontal
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS - 2; c++)
      if (g[r][c] === g[r][c + 1] && g[r][c] === g[r][c + 2]) {
        let len = 3; while (c + len < COLS && g[r][c + len] === g[r][c]) len++;
        for (let k = 0; k < len; k++) matched.add(`${r},${c + k}`);
      }
  // Vertical
  for (let c = 0; c < COLS; c++)
    for (let r = 0; r < ROWS - 2; r++)
      if (g[r][c] === g[r + 1][c] && g[r][c] === g[r + 2][c]) {
        let len = 3; while (r + len < ROWS && g[r + len][c] === g[r][c]) len++;
        for (let k = 0; k < len; k++) matched.add(`${r + k},${c}`);
      }
  return matched;
};

const swapCells = (g: Grid, r1: number, c1: number, r2: number, c2: number): Grid => {
  const n = g.map(row => [...row]);
  [n[r1][c1], n[r2][c2]] = [n[r2][c2], n[r1][c1]];
  return n;
};

const dropAndFill = (g: Grid, matched: Set<string>): Grid => {
  const n = g.map(row => [...row]);
  matched.forEach(k => { const [r, c] = k.split(',').map(Number); n[r][c] = ''; });
  for (let c = 0; c < COLS; c++) {
    let empty = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (n[r][c] !== '') { n[empty][c] = n[r][c]; if (empty !== r) n[r][c] = ''; empty--; }
    }
    for (let r = empty; r >= 0; r--) n[r][c] = randGem();
  }
  return n;
};

const isAdjacent = (r1: number, c1: number, r2: number, c2: number) =>
  (Math.abs(r1 - r2) === 1 && c1 === c2) || (Math.abs(c1 - c2) === 1 && r1 === r2);

const hasValidMoves = (g: Grid): boolean => {
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) {
      const adjs: [number, number][] = [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]];
      for (const [nr, nc] of adjs) {
        if (nr < 0 || nr >= ROWS || nc < 0 || nc >= COLS) continue;
        const swapped = swapCells(g, r, c, nr, nc);
        if (findMatches(swapped).size > 0) return true;
      }
    }
  return false;
};

// ─── Auto-resolve all matches (cascade) ──────────────────────────────────────
const cascade = (g: Grid): { grid: Grid; pts: number } => {
  let pts = 0;
  let cur = g.map(row => [...row]);
  while (true) {
    const matched = findMatches(cur);
    if (matched.size === 0) break;
    pts += matched.size * 10;
    cur = dropAndFill(cur, matched);
  }
  return { grid: cur, pts };
};

// ─── State ────────────────────────────────────────────────────────────────────
interface GS {
  grid: Grid; selected: [number, number] | null;
  score: number; moves: number; best: number;
}

const fresh = (best = 0): GS => {
  const grid = makeGrid();
  const { grid: g2, pts } = cascade(grid);
  return { grid: g2, selected: null, score: pts, moves: 30, best };
};

// ─── Component ────────────────────────────────────────────────────────────────
export default function MatchThreeGame() {
  const [state, setState] = useState<GS>(fresh());

  const tap = useCallback((r: number, c: number) => {
    setState(prev => {
      if (prev.moves <= 0) return prev;
      if (!prev.selected) return { ...prev, selected: [r, c] };
      const [sr, sc] = prev.selected;
      if (sr === r && sc === c) return { ...prev, selected: null };

      if (!isAdjacent(sr, sc, r, c)) return { ...prev, selected: [r, c] };

      const swapped = swapCells(prev.grid, sr, sc, r, c);
      const matched = findMatches(swapped);
      if (matched.size === 0) return { ...prev, selected: null }; // invalid swap

      const { grid, pts } = cascade(swapped);
      const score = prev.score + pts;
      const moves = prev.moves - 1;

      // Reshuffle if no valid moves
      let finalGrid = grid;
      if (!hasValidMoves(finalGrid)) {
        const { grid: rg, pts: rp } = cascade(makeGrid());
        finalGrid = rg;
      }

      return { grid: finalGrid, selected: null, score, moves, best: Math.max(prev.best, score) };
    });
  }, []);

  const { grid, selected, score, moves, best } = state;
  const over = moves <= 0;

  const cellBg = (r: number, c: number) => {
    if (selected && selected[0] === r && selected[1] === c) return '#1a2a4a';
    return '#13132a';
  };
  const cellBorder = (r: number, c: number) => {
    if (selected && selected[0] === r && selected[1] === c) return '#3d9bff';
    return '#2d2d5a';
  };

  return (
    <SafeAreaView style={s.safe}>
      <View style={s.container}>
        <Text style={s.title}>🍬 Gem Gap</Text>
        <View style={s.hud}>
          <Stat label="Score" value={score} color="#f5c542" />
          <Stat label="Moves" value={moves} color={moves <= 5 ? '#e74c8b' : '#2ecc71'} />
          <Stat label="Best" value={best} color="#a569f5" />
        </View>

        {/* Grid */}
        <View style={s.grid}>
          {grid.map((row, r) => (
            <View key={r} style={s.row}>
              {row.map((gem, c) => (
                <TouchableOpacity
                  key={c}
                  style={[s.cell, { backgroundColor: cellBg(r, c), borderColor: cellBorder(r, c) }]}
                  onPress={() => !over && tap(r, c)}
                  activeOpacity={0.7}
                >
                  <Text style={s.gem}>{gem}</Text>
                </TouchableOpacity>
              ))}
            </View>
          ))}
        </View>

        {over && (
          <Text style={s.overText}>🏁 Game Over! Final Score {score}</Text>
        )}

        <TouchableOpacity style={s.resetBtn} onPress={() => setState(p => fresh(p.best))} activeOpacity={0.7}>
          <Text style={s.resetText}>↺ {over ? 'Play Again' : 'Restart'}</Text>
        </TouchableOpacity>

        <Text style={s.hint}>Select a gem, tap adjacent to swap. Match 3 to score.</Text>
      </View>
    </SafeAreaView>
  );
}

function Stat({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <View style={s.statBox}>
      <Text style={[s.statVal, { color }]}>{value}</Text>
      <Text style={s.statLabel}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0b0b16' },
  container: { flex: 1, alignItems: 'center', paddingTop: 12, paddingHorizontal: 12 },
  title: { fontSize: 22, color: '#f5c542', fontWeight: 'bold', letterSpacing: 3, marginBottom: 10 },
  hud: { flexDirection: 'row', gap: 14, marginBottom: 14 },
  statBox: { backgroundColor: '#13132a', borderRadius: 10, paddingHorizontal: 16, paddingVertical: 8, alignItems: 'center', minWidth: 72 },
  statVal: { fontSize: 18, fontWeight: 'bold', fontFamily: 'monospace' },
  statLabel: { fontSize: 10, color: '#555577', fontFamily: 'monospace' },
  grid: { gap: GAP },
  row: { flexDirection: 'row', gap: GAP },
  cell: { width: CELL, height: CELL, borderRadius: 10, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  gem: { fontSize: 26 },
  overText: { color: '#f5c542', fontSize: 18, fontWeight: 'bold', fontFamily: 'monospace', marginTop: 14 },
  resetBtn: { marginTop: 12, borderWidth: 1.5, borderColor: '#f5c542', borderRadius: 8, paddingHorizontal: 28, paddingVertical: 10 },
  resetText: { color: '#f5c542', fontWeight: 'bold', fontFamily: 'monospace', fontSize: 15 },
  hint: { color: '#555577', fontFamily: 'monospace', fontSize: 11, marginTop: 8, textAlign: 'center' },
});