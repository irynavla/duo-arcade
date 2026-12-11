import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Zap, Crosshair, Radio, Flame, Lock, Trophy, RotateCcw,
  Play, Sparkles, Bomb, Cpu, Swords, Grid3X3, Eye,
  Copy, Check, ArrowLeft, Wifi, Ship, CircleDot, BookOpen,
  Shuffle, SlidersHorizontal, ChevronDown, ChevronUp, RotateCw, Wand2
} from 'lucide-react';
import { joinGameRoom, hasSupabaseConfig } from './lib/roomClient';

const DEFAULT_BIRTHDAY_CONFIG = {
  targetMonth: '12', // '01' to '12'
  targetDay: '11',   // '01' to '31'
  recipientName: '', // Optional override (defaults to his entered callsign)
  customNote:
    "Happy Birthday! You got to stop winning, but today is an exception",
};

const PROFILE_STORAGE_KEY = 'duo_arcade_profile_v1';

const CATEGORIES = ['ALL', 'CLASSIC', 'STRATEGY', 'REFLEX', 'TACTICAL', 'MIND'];

const GAMES = [
  {
    id: 'battleship',
    title: 'Battleships',
    category: 'TACTICAL',
    icon: Ship,
    desc: 'Deploy your fleet anywhere on the 5×5 grid and hunt your rival’s ships.',
    rules: [
      'Place your 3-tile Cruiser and 2-tile Patrol Boat anywhere on the 5×5 grid (or tap Auto-Deploy).',
      'Tap Rotate to switch between Horizontal and Vertical orientation before placing.',
      'Once both fleets are locked, fire torpedoes to sink all 5 enemy hull segments.',
    ],
    variants: [
      { id: 'standard', name: 'Standard Patrol (14 Shots)', targetText: 'Deploy your fleet, then sink all 5 enemy tiles within 14 shots.' },
      { id: 'blitz', name: 'Low Ammo Blitz (10 Shots)', targetText: 'Precision strike: sink all 5 enemy tiles in just 10 shots.' },
      { id: 'salvo', name: 'Sonar Sweep (12 Shots)', targetText: 'Starts with 1 enemy coordinate revealed; sink all 5 tiles in 12 shots.' },
    ],
  },
  {
    id: 'connect4',
    title: '4-in-a-Row',
    category: 'CLASSIC',
    icon: CircleDot,
    desc: 'Drop discs into columns to connect lines before your rival.',
    rules: [
      'Tap any column to drop your Sage disc to the lowest open slot.',
      'Rival drops Burgundy discs on alternating turns.',
      'Complete the active round objective before the board fills.',
    ],
    variants: [
      { id: 'standard', name: 'Classic 4-Line', targetText: 'Connect 4 discs horizontally, vertically, or diagonally.' },
      { id: 'popout', name: 'Double-Drop Blitz', targetText: 'Connect 4—every 3rd turn drops a bonus column block.' },
      { id: 'five', name: '5-in-a-Row Marathon', targetText: 'Connect 5 discs in a straight or diagonal line to win.' },
    ],
  },
  {
    id: 'ttt',
    title: 'Tic-Tac-Toe',
    category: 'CLASSIC',
    icon: Grid3X3,
    desc: 'Fast tactical grid duels with shifting board sizes and win rules.',
    rules: [
      'Tap any empty cell to place your Sage X.',
      'Check the active round modifier—some rounds invert the win condition.',
    ],
    variants: [
      { id: 'classic3', name: 'Classic 3×3', targetText: 'First to get 3-in-a-row wins the round.' },
      { id: 'misere', name: 'Misère (Reverse)', targetText: 'AVOID 3-in-a-row! Whoever completes a line of 3 LOSES.' },
      { id: 'grid4', name: '4×4 Tactical', targetText: 'Expanded 4×4 board—get 3-in-a-row twice (2 points) to win.' },
    ],
  },
  {
    id: 'tug',
    title: 'Tug-of-War Reflex',
    category: 'REFLEX',
    icon: Swords,
    desc: 'High-speed tapping duel with shifting momentum and hold timers.',
    rules: [
      'Tap the pull pad rapidly to drag the energy core into your Sage Zone.',
      'In 2-phone rooms, every tap pushes against your rival live.',
    ],
    variants: [
      { id: 'sprint', name: 'Standard Sprint', targetText: 'Pull the core to 95% on the Sage side.' },
      { id: 'heavy', name: 'Heavy Anchor', targetText: 'Double resistance—requires rapid burst tapping to move the core.' },
      { id: 'endurance', name: '10-Second Hold', targetText: 'Hold the core above 65% when the 10s round timer expires.' },
    ],
  },
  {
    id: 'chain',
    title: 'Chain Reaction',
    category: 'STRATEGY',
    icon: Flame,
    desc: 'Overload grid cells to trigger cascading territory conversions.',
    rules: [
      'Tap neutral or Sage cells to add energy orbs.',
      'When a cell hits critical mass, it explodes and converts adjacent rival tiles.',
    ],
    variants: [
      { id: 'domination', name: '10-Tile Control', targetText: 'Own 10 or more of the 16 cells simultaneously.' },
      { id: 'volatile', name: 'Hair-Trigger (2-Mass)', targetText: 'Cells detonate at just 2 orbs—reach 11 tiles to win.' },
      { id: 'wipeout', name: 'Total Wipeout', targetText: 'Eliminate every Burgundy tile after turn 3.' },
    ],
  },
  {
    id: 'tank',
    title: 'Artillery Duel',
    category: 'TACTICAL',
    icon: Crosshair,
    desc: 'Calculate angle, power, and wind drift to hit the enemy bunker.',
    rules: [
      'Adjust barrel elevation angle and charge power, then press FIRE.',
      'Account for wind drift if active in the current round modifier.',
    ],
    variants: [
      { id: 'calm', name: 'Calm Skies', targetText: 'Land a shell within ±7m of the enemy target.' },
      { id: 'windy', name: 'Crosswind Gale', targetText: 'Wind shifts your shot by ±12m—land within ±6m.' },
      { id: 'twohit', name: 'Double Armor', targetText: 'Bunker has heavy plating—score 2 direct hits within ±9m.' },
    ],
  },
  {
    id: 'wavelength',
    title: 'Wavelength Sync',
    category: 'MIND',
    icon: Radio,
    desc: 'Tune the frequency dial to match the hidden target from a clue.',
    rules: [
      'Read the two-pole spectrum clue and slide the dial where the concept belongs.',
      'Lock in your frequency within the target tolerance band.',
    ],
    variants: [
      { id: 'wide', name: 'Wide Band (±15%)', targetText: 'Guess within 15% of the hidden target frequency.' },
      { id: 'narrow', name: 'Laser Tune (±8%)', targetText: 'High precision: guess within 8% of the hidden target.' },
      { id: 'tworound', name: 'Best-of-2 Sync', targetText: 'Hit within ±16% twice in a row to lock the channel.' },
    ],
  },
  {
    id: 'bomb',
    title: 'Bomb Defusal',
    category: 'TACTICAL',
    icon: Bomb,
    desc: 'Cut color-coded wires under time pressure using logic rules.',
    rules: [
      'Follow the exact wire sequence displayed on the casing.',
      'Cutting a wire out of order detonates the device immediately.',
    ],
    variants: [
      { id: 'standard', name: '12s Standard Timer', targetText: 'Cut all 4 wires in sequence within 12 seconds.' },
      { id: 'reverse', name: 'Reverse Protocol (14s)', targetText: 'Cut the displayed sequence BACKWARDS (from last to first).' },
      { id: 'speed', name: '8s Sudden Death', targetText: 'Cut all 4 wires in order in just 8 seconds.' },
    ],
  },
  {
    id: 'quickdraw',
    title: 'Solar Quickdraw',
    category: 'REFLEX',
    icon: Zap,
    desc: 'Wait for the Sage flash and tap faster than your rival’s reaction time.',
    rules: [
      'Keep your finger poised while the screen glows Burgundy.',
      'Tap the instant it flashes Sage Green. Tapping early forfeits the round.',
    ],
    variants: [
      { id: 'single', name: 'One-Shot Duel', targetText: 'React faster than 420ms after the Sage signal.' },
      { id: 'hairtrigger', name: 'Pro Reflex (<300ms)', targetText: 'React in under 300ms after the Sage flash.' },
      { id: 'best2', name: 'Best of 3 Draws', targetText: 'Win 2 out of 3 reaction rounds (<450ms each).' },
    ],
  },
  {
    id: 'memory',
    title: 'Signal Matrix',
    category: 'MIND',
    icon: Cpu,
    desc: 'Memorize and replay encrypted node flashes.',
    rules: [
      'Watch the nodes light up in sequence.',
      'Tap the nodes back in the exact order shown.',
    ],
    variants: [
      { id: 'len4', name: '4-Node Sequence', targetText: 'Repeat a 4-step pattern cleanly.' },
      { id: 'len6', name: '6-Node Overdrive', targetText: 'Repeat an extended 6-step pattern without a single error.' },
      { id: 'reverse', name: 'Mirror Recall (4-Node)', targetText: 'Tap the 4-step sequence in REVERSE order.' },
    ],
  },
  {
    id: 'cipher',
    title: 'Vault Cipher',
    category: 'MIND',
    icon: Lock,
    desc: 'Crack the secret 3-digit combination using high/low telemetry.',
    rules: [
      'Enter a 3-digit number and submit to test the vault.',
      'Use TOO HIGH / TOO LOW feedback to narrow the range.',
    ],
    variants: [
      { id: 'tries7', name: 'Standard Vault (7 Tries)', targetText: 'Crack the 100–999 code within 7 attempts.' },
      { id: 'tries5', name: 'Tight Security (5 Tries)', targetText: 'Crack the 100–999 code in 5 attempts or fewer.' },
      { id: 'even', name: 'Even-Only Vault (5 Tries)', targetText: 'Code is guaranteed to be an EVEN number (100–998)—crack in 5 tries.' },
    ],
  },
  {
    id: 'rps',
    title: 'Tactical Gambit',
    category: 'STRATEGY',
    icon: Eye,
    desc: 'Outsmart your rival in Clash, Shield, and Breach maneuvers.',
    rules: [
      'CLASH beats BREACH • BREACH beats SHIELD • SHIELD beats CLASH.',
      'Read the round modifier for bonus points on specific maneuvers.',
    ],
    variants: [
      { id: 'bo3', name: 'First to 2 Points', targetText: 'Standard triangle—first to 2 wins takes the match.' },
      { id: 'bo5', name: 'First to 3 Points', targetText: 'Extended duel—first to 3 wins takes the match.' },
      { id: 'breach2x', name: 'Double Breach', targetText: 'Winning with BREACH awards 2 points! First to 3 points wins.' },
    ],
  },
];

const MONTHS = [
  { val: '01', label: 'January' }, { val: '02', label: 'February' },
  { val: '03', label: 'March' }, { val: '04', label: 'April' },
  { val: '05', label: 'May' }, { val: '06', label: 'June' },
  { val: '07', label: 'July' }, { val: '08', label: 'August' },
  { val: '09', label: 'September' }, { val: '10', label: 'October' },
  { val: '11', label: 'November' }, { val: '12', label: 'December' },
];

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  return Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
}

function generateRandomFleet5x5() {
  const ships = new Set();
  // 1x3 Cruiser
  const horiz1 = Math.random() > 0.5;
  const r1 = Math.floor(Math.random() * (horiz1 ? 5 : 3));
  const c1 = Math.floor(Math.random() * (horiz1 ? 3 : 5));
  [0, 1, 2].forEach((offset) => {
    ships.add(horiz1 ? r1 * 5 + (c1 + offset) : (r1 + offset) * 5 + c1);
  });
  // 1x2 Patrol Boat
  while (ships.size < 5) {
    const horiz2 = Math.random() > 0.5;
    const r2 = Math.floor(Math.random() * (horiz2 ? 5 : 4));
    const c2 = Math.floor(Math.random() * (horiz2 ? 4 : 5));
    const a = r2 * 5 + c2;
    const b = horiz2 ? r2 * 5 + (c2 + 1) : (r2 + 1) * 5 + c2;
    if (!ships.has(a) && !ships.has(b)) {
      ships.add(a);
      ships.add(b);
    }
  }
  return ships;
}

// ============================================================================
// CONFETTI & BIRTHDAY TAKEOVER OVERLAY
// ============================================================================
function BirthdayTakeover({ recipientName, customNote, onDismiss }) {
  const pieces = useMemo(() => {
    const colors = ['#84A98C', '#A3B18A', '#801830', '#B5344F', '#F4F1EA', '#D4AF37'];
    return Array.from({ length: 70 }, (_, i) => ({
      id: i,
      left: `${Math.random() * 100}%`,
      delay: `${Math.random() * 1.8}s`,
      duration: `${2.5 + Math.random() * 2.1}s`,
      color: colors[i % colors.length],
      size: 6 + (i % 7),
    }));
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-5 bg-[#0B120E]/95 backdrop-blur-md overflow-hidden">
      <style>{`
        @keyframes confettiFall {
          0% { transform: translateY(-15vh) rotate(0deg); opacity: 1; }
          100% { transform: translateY(110vh) rotate(720deg); opacity: 0.85; }
        }
        @keyframes glitchPulse {
          0%, 100% { transform: translate(0); }
          20% { transform: translate(-2px, 1px); }
          40% { transform: translate(2px, -1px); }
          60% { transform: translate(-1px, -1px); }
          80% { transform: translate(1px, 2px); }
        }
      `}</style>

      {pieces.map((p) => (
        <div
          key={p.id}
          style={{
            position: 'absolute',
            top: 0,
            left: p.left,
            width: `${p.size}px`,
            height: `${p.size * 1.5}px`,
            backgroundColor: p.color,
            borderRadius: '2px',
            animation: `confettiFall ${p.duration} linear ${p.delay} infinite`,
          }}
        />
      ))}

      <div
        style={{ animation: 'glitchPulse 0.35s ease-in-out 2' }}
        className="relative z-10 w-full max-w-md rounded-3xl border border-[#84A98C]/40 bg-gradient-to-b from-[#17241D] via-[#141D18] to-[#261118] p-7 text-center shadow-2xl"
      >
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#801830]/30 border border-[#B5344F]/50">
          <Sparkles className="h-8 w-8 text-[#A3B18A]" />
        </div>

        <p className="text-xs font-semibold uppercase tracking-[0.25em] text-[#A3B18A]">
          OVERRIDE COMPLETE // 3 WINS UNLOCKED
        </p>

        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-[#F4F1EA]">
          Happy Birthday{recipientName ? `, ${recipientName}` : ''}!
        </h1>

        <p className="mt-4 text-sm leading-relaxed text-[#D7DDD9]">{customNote}</p>

        <button
          onClick={onDismiss}
          className="mt-6 w-full rounded-xl bg-[#84A98C] py-3.5 text-sm font-bold text-[#0B120E] transition active:scale-[0.98] hover:bg-[#A3B18A]"
        >
          Back to Arcade
        </button>
      </div>
    </div>
  );
}

// ============================================================================
// DYNAMIC MINI-GAME ARENA (12 GAMES × 3 MODIFIERS + LIVE ROOM SYNC)
// ============================================================================
function MiniGameArena({
  game,
  variant,
  playerName,
  isPeerConnected,
  sendRoomEvent,
  incomingEvent,
  onFinish,
  onExit,
  onSwitchVariant,
}) {
  const [phase, setPhase] = useState('playing');
  const [statusText, setStatusText] = useState('');
  const [showRules, setShowRules] = useState(false);

  // --- 1. Battleships Custom Placement & Combat State ---
  const [shipPhase, setShipPhase] = useState('place'); // 'place' | 'wait_peer' | 'battle'
  const [myShips, setMyShips] = useState(() => new Set());
  const [placedShipsList, setPlacedShipsList] = useState([]); // [{ name, cells: [] }]
  const [shipOrientation, setShipOrientation] = useState('H'); // 'H' | 'V'
  const [placementHint, setPlacementHint] = useState('Place your 3-tile Cruiser');

  const [enemyShips, setEnemyShips] = useState(() => generateRandomFleet5x5());
  const [enemyRevealed, setEnemyRevealed] = useState(() => Array(25).fill(false));
  const [myRevealedByEnemy, setMyRevealedByEnemy] = useState(() => Array(25).fill(false));
  const maxShots = variant.id === 'blitz' ? 10 : variant.id === 'salvo' ? 12 : 14;
  const [shotsLeft, setShotsLeft] = useState(maxShots);

  // --- 2. 4-in-a-Row State ---
  const [c4Board, setC4Board] = useState(() => Array.from({ length: 6 }, () => Array(7).fill(0)));
  const [c4Turns, setC4Turns] = useState(0);

  // --- 3. Tic-Tac-Toe State ---
  const tttSize = variant.id === 'grid4' ? 4 : 3;
  const [tttBoard, setTttBoard] = useState(() => Array(tttSize * tttSize).fill(0));
  const [tttPoints, setTttPoints] = useState({ you: 0, rival: 0 });

  // --- 4. Tug-of-War State ---
  const [tugPos, setTugPos] = useState(50);
  const [tugTimer, setTugTimer] = useState(10);

  // --- 5. Chain Reaction State ---
  const [chainGrid, setChainGrid] = useState(() => Array(16).fill(null).map(() => ({ owner: 0, count: 0 })));
  const [chainTurns, setChainTurns] = useState(0);

  // --- 6. Artillery Duel State ---
  const [angle, setAngle] = useState(45);
  const [power, setPower] = useState(60);
  const [targetDist] = useState(() => 52 + Math.floor(Math.random() * 36));
  const [wind] = useState(() => (variant.id === 'windy' ? (Math.random() > 0.5 ? 10 : -10) : 0));
  const [lastShot, setLastShot] = useState(null);
  const [bunkerHits, setBunkerHits] = useState(0);

  // --- 7. Wavelength State ---
  const [waveTarget, setWaveTarget] = useState(() => 15 + Math.floor(Math.random() * 70));
  const [waveGuess, setWaveGuess] = useState(50);
  const [waveHits, setWaveHits] = useState(0);
  const [waveClueIdx, setWaveClueIdx] = useState(() => Math.floor(Math.random() * 4));
  const waveClues = [
    'Morning Espresso → Midnight Drive',
    'Subtle Nod → Full Standing Ovation',
    'Cool Breeze → Summer Heatwave',
    'Casual Warmup → Game 7 Finals',
  ];

  // --- 8. Bomb Defusal State ---
  const [wireOrder] = useState(() => ['SAGE', 'BURGUNDY', 'CREAM', 'SLATE'].sort(() => Math.random() - 0.5));
  const [cutWires, setCutWires] = useState([]);
  const [bombTime, setBombTime] = useState(variant.id === 'speed' ? 8 : variant.id === 'reverse' ? 14 : 12);

  // --- 9. Quickdraw State ---
  const [drawState, setDrawState] = useState('wait');
  const [goTimestamp, setGoTimestamp] = useState(0);
  const [drawWins, setDrawWins] = useState(0);

  // --- 10. Memory Matrix State ---
  const seqLen = variant.id === 'len6' ? 6 : 4;
  const [seq, setSeq] = useState([]);
  const [userSeq, setUserSeq] = useState([]);
  const [litPad, setLitPad] = useState(null);

  // --- 11. Vault Cipher State ---
  const [secretCode] = useState(() => {
    const raw = 100 + Math.floor(Math.random() * 898);
    return variant.id === 'even' ? (raw % 2 === 0 ? raw : raw + 1) : raw;
  });
  const [cipherInput, setCipherInput] = useState('');
  const [cipherHints, setCipherHints] = useState([]);

  // --- 12. Tactical Gambit State ---
  const [rpsScore, setRpsScore] = useState({ you: 0, rival: 0, log: 'Select your opening maneuver' });

  const resolveMatch = (didWin, message, broadcastLoss = true) => {
    if (phase !== 'playing') return;
    setStatusText(message);
    setPhase(didWin ? 'won' : 'lost');
    if (didWin && isPeerConnected && broadcastLoss) {
      sendRoomEvent('RIVAL_WON_ROUND', { gameId: game.id });
    }
    setTimeout(() => onFinish(didWin), 1550);
  };

  // Listen for live 2-phone room events inside active game
  useEffect(() => {
    if (!incomingEvent || phase !== 'playing') return;

    if (incomingEvent.type === 'RIVAL_WON_ROUND' && incomingEvent.gameId === game.id) {
      resolveMatch(false, 'Your rival finished the objective first!', false);
    }

    if (incomingEvent.type === 'TUG_PUSH' && game.id === 'tug') {
      setTugPos((p) => {
        const next = Math.max(0, p - 4.8);
        if (next <= 5 && variant.id !== 'endurance') {
          resolveMatch(false, 'Rival pulled the core across the Burgundy line!', false);
        }
        return next;
      });
    }

    if (incomingEvent.type === 'SHIP_FLEET_READY' && game.id === 'battleship') {
      setEnemyShips(new Set(incomingEvent.fleet));
      if (shipPhase === 'wait_peer') {
        const initialRev = Array(25).fill(false);
        if (variant.id === 'salvo' && incomingEvent.fleet?.length > 0) {
          initialRev[incomingEvent.fleet[0]] = true;
        }
        setEnemyRevealed(initialRev);
        setShipPhase('battle');
      }
    }

    if (incomingEvent.type === 'SHIP_SHOT' && game.id === 'battleship') {
      setMyRevealedByEnemy((prev) => {
        const next = [...prev];
        next[incomingEvent.idx] = true;
        return next;
      });
    }
  }, [incomingEvent]);

  // Battleships Placement Handlers
  const handlePlaceShipCell = (idx) => {
    if (placedShipsList.length >= 2) return;
    const shipLen = placedShipsList.length === 0 ? 3 : 2;
    const shipName = placedShipsList.length === 0 ? 'Cruiser (3)' : 'Patrol Boat (2)';
    const row = Math.floor(idx / 5);
    const col = idx % 5;

    const cells = [];
    for (let i = 0; i < shipLen; i++) {
      const r = shipOrientation === 'H' ? row : row + i;
      const c = shipOrientation === 'H' ? col + i : col;
      if (r >= 5 || c >= 5) {
        setPlacementHint('Out of bounds! Rotate or pick another square.');
        return;
      }
      const cellIdx = r * 5 + c;
      if (myShips.has(cellIdx)) {
        setPlacementHint('Overlaps existing ship! Choose open water.');
        return;
      }
      cells.push(cellIdx);
    }

    const nextSet = new Set(myShips);
    cells.forEach((c) => nextSet.add(c));
    const nextList = [...placedShipsList, { name: shipName, cells }];
    setMyShips(nextSet);
    setPlacedShipsList(nextList);

    if (nextList.length === 1) {
      setPlacementHint('Cruiser locked! Now place your 2-tile Patrol Boat.');
    } else {
      setPlacementHint('Fleet ready! Tap Launch Battle.');
    }
  };

  const handleAutoDeployShips = () => {
    const generated = generateRandomFleet5x5();
    const arr = Array.from(generated);
    setMyShips(generated);
    setPlacedShipsList([
      { name: 'Cruiser (3)', cells: arr.slice(0, 3) },
      { name: 'Patrol Boat (2)', cells: arr.slice(3, 5) },
    ]);
    setPlacementHint('Fleet auto-deployed! Tap Launch Battle.');
  };

  const handleResetShipPlacement = () => {
    setMyShips(new Set());
    setPlacedShipsList([]);
    setPlacementHint('Place your 3-tile Cruiser');
  };

  const handleLockFleetAndStart = () => {
    if (myShips.size < 5) return;
    if (isPeerConnected) {
      sendRoomEvent('SHIP_FLEET_READY', { fleet: Array.from(myShips) });
      // If peer already sent their fleet while we were placing, go straight to battle
      if (enemyShips.size === 5 && shipPhase === 'place') {
        const initialRev = Array(25).fill(false);
        if (variant.id === 'salvo') {
          const firstShip = Array.from(enemyShips)[0];
          initialRev[firstShip] = true;
        }
        setEnemyRevealed(initialRev);
        setShipPhase('battle');
      } else {
        setShipPhase('wait_peer');
      }
    } else {
      const aiFleet = generateRandomFleet5x5();
      setEnemyShips(aiFleet);
      const initialRev = Array(25).fill(false);
      if (variant.id === 'salvo') {
        const firstShip = Array.from(aiFleet)[0];
        initialRev[firstShip] = true;
      }
      setEnemyRevealed(initialRev);
      setShipPhase('battle');
    }
  };

  // Helpers for 4-in-a-Row line check
  const checkConnect4Win = (board, player, needed) => {
    const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 7; c++) {
        if (board[r][c] !== player) continue;
        for (const [dr, dc] of dirs) {
          let streak = 1;
          for (let k = 1; k < needed; k++) {
            const nr = r + dr * k;
            const nc = c + dc * k;
            if (nr >= 0 && nr < 6 && nc >= 0 && nc < 7 && board[nr][nc] === player) streak++;
            else break;
          }
          if (streak >= needed) return true;
        }
      }
    }
    return false;
  };

  // Helpers for Tic-Tac-Toe line check
  const checkTTTLine = (board, size, player) => {
    for (let r = 0; r < size; r++) {
      for (let c = 0; c <= size - 3; c++) {
        if (board[r * size + c] === player && board[r * size + c + 1] === player && board[r * size + c + 2] === player) return true;
      }
    }
    for (let c = 0; c < size; c++) {
      for (let r = 0; r <= size - 3; r++) {
        if (board[r * size + c] === player && board[(r + 1) * size + c] === player && board[(r + 2) * size + c] === player) return true;
      }
    }
    for (let r = 0; r <= size - 3; r++) {
      for (let c = 0; c <= size - 3; c++) {
        if (board[r * size + c] === player && board[(r + 1) * size + c + 1] === player && board[(r + 2) * size + c + 2] === player) return true;
        if (board[r * size + c + 2] === player && board[(r + 1) * size + c + 1] === player && board[(r + 2) * size + c] === player) return true;
      }
    }
    return false;
  };

  // Tug-of-war timer & AI pull (disabled when live peer is connected so it's pure PvP!)
  useEffect(() => {
    if (game.id !== 'tug' || phase !== 'playing') return;
    let pullId;
    if (!isPeerConnected) {
      pullId = setInterval(() => {
        setTugPos((prev) => {
          const pull = variant.id === 'heavy' ? 3.2 : 2.3;
          const next = prev - (pull + Math.random() * 1.8);
          if (next <= 5 && variant.id !== 'endurance') {
            resolveMatch(false, 'Rival pulled the core across the Burgundy line!', false);
            return 0;
          }
          return Math.max(0, next);
        });
      }, 240);
    }

    let clockId;
    if (variant.id === 'endurance') {
      clockId = setInterval(() => {
        setTugTimer((t) => {
          if (t <= 1) {
            setTugPos((latest) => {
              if (latest >= 65) resolveMatch(true, `Held the core at ${Math.round(latest)}% when time expired!`);
              else resolveMatch(false, `Ended at ${Math.round(latest)}% (needed 65%+).`, false);
              return latest;
            });
            return 0;
          }
          return t - 1;
        });
      }, 1000);
    }
    return () => {
      if (pullId) clearInterval(pullId);
      if (clockId) clearInterval(clockId);
    };
  }, [game.id, phase, variant.id, isPeerConnected]);

  // Bomb timer
  useEffect(() => {
    if (game.id !== 'bomb' || phase !== 'playing') return;
    const id = setInterval(() => {
      setBombTime((t) => {
        if (t <= 1) {
          resolveMatch(false, 'Timer hit zero!', false);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [game.id, phase]);

  // Quickdraw trigger
  useEffect(() => {
    if (game.id !== 'quickdraw' || phase !== 'playing') return;
    setDrawState('wait');
    const t = setTimeout(() => {
      setDrawState('go');
      setGoTimestamp(Date.now());
    }, 1300 + Math.random() * 2200);
    return () => clearTimeout(t);
  }, [game.id, phase, drawWins]);

  // Memory sequence init
  useEffect(() => {
    if (game.id !== 'memory') return;
    const generated = Array.from({ length: seqLen }, () => Math.floor(Math.random() * 4));
    setSeq(generated);
    setUserSeq([]);
    generated.forEach((pad, idx) => {
      setTimeout(() => setLitPad(pad), 420 * (idx + 1));
      setTimeout(() => setLitPad(null), 420 * (idx + 1) + 240);
    });
  }, [game.id, seqLen]);

  const renderGameBody = () => {
    switch (game.id) {
      case 'battleship': {
        // STEP 1: CUSTOM SHIP PLACEMENT BOARD
        if (shipPhase === 'place') {
          return (
            <div className="space-y-4">
              <div className="flex items-center justify-between rounded-xl bg-[#0B120E] px-3.5 py-2.5 border border-[#26382E] text-xs">
                <span className="font-semibold text-[#A3B18A]">{placementHint}</span>
                <button
                  onClick={() => setShipOrientation((o) => (o === 'H' ? 'V' : 'H'))}
                  className="flex items-center gap-1 rounded-lg bg-[#17241D] border border-[#26382E] px-2.5 py-1 font-bold text-[#F4F1EA]"
                >
                  <RotateCw className="h-3.5 w-3.5 text-[#84A98C]" />
                  {shipOrientation === 'H' ? 'Horiz' : 'Vert'}
                </button>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {Array.from({ length: 25 }, (_, idx) => {
                  const hasShip = myShips.has(idx);
                  return (
                    <button
                      key={idx}
                      onClick={() => handlePlaceShipCell(idx)}
                      className={`aspect-square rounded-xl border text-xs font-black transition ${hasShip
                          ? 'bg-[#84A98C] border-[#F4F1EA] text-[#0B120E]'
                          : 'bg-[#0B120E] border-[#26382E] text-[#8F9E94] hover:border-[#84A98C]/50'
                        }`}
                    >
                      {hasShip ? 'SHIP' : '·'}
                    </button>
                  );
                })}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={handleAutoDeployShips}
                  className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-[#121C16] border border-[#26382E] py-2.5 text-xs font-bold text-[#F4F1EA]"
                >
                  <Wand2 className="h-3.5 w-3.5 text-[#A3B18A]" /> Auto-Deploy
                </button>
                <button
                  onClick={handleResetShipPlacement}
                  className="rounded-xl bg-[#121C16] border border-[#26382E] px-4 py-2.5 text-xs font-bold text-[#8F9E94]"
                >
                  Clear
                </button>
              </div>

              <button
                disabled={myShips.size < 5}
                onClick={handleLockFleetAndStart}
                className={`w-full rounded-xl py-3.5 text-sm font-extrabold tracking-wide transition ${myShips.size === 5
                    ? 'bg-[#84A98C] text-[#0B120E] shadow-lg active:scale-95'
                    : 'bg-[#121C16] border border-[#26382E] text-[#8F9E94] opacity-50'
                  }`}
              >
                LOCK FLEET & LAUNCH ({myShips.size}/5)
              </button>
            </div>
          );
        }

        if (shipPhase === 'wait_peer') {
          return (
            <div className="rounded-2xl bg-[#0B120E] border border-[#26382E] p-6 text-center space-y-2">
              <p className="text-sm font-bold text-[#84A98C]">Fleet Locked!</p>
              <p className="text-xs text-[#8F9E94]">Waiting for your rival on the other phone to finish placing ships...</p>
            </div>
          );
        }

        // STEP 2: TORPEDO STRIKE GRID
        const hitsFound = Array.from(enemyShips).filter((idx) => enemyRevealed[idx]).length;
        return (
          <div className="space-y-4 text-center">
            <div className="flex justify-between rounded-xl bg-[#0B120E] px-4 py-2.5 border border-[#26382E] text-xs font-bold">
              <span className="text-[#84A98C]">ENEMY HITS: {hitsFound}/5</span>
              <span className="text-[#B5344F]">SHOTS LEFT: {shotsLeft}</span>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {enemyRevealed.map((isRev, idx) => {
                const isShip = enemyShips.has(idx);
                return (
                  <button
                    key={idx}
                    disabled={isRev || phase !== 'playing'}
                    onClick={() => {
                      const nextRev = [...enemyRevealed];
                      nextRev[idx] = true;
                      const nextShots = shotsLeft - 1;
                      setEnemyRevealed(nextRev);
                      setShotsLeft(nextShots);

                      if (isPeerConnected) {
                        sendRoomEvent('SHIP_SHOT', { idx });
                      }

                      const totalHits = Array.from(enemyShips).filter((s) => nextRev[s]).length;
                      if (totalHits >= 5) {
                        resolveMatch(true, `Enemy fleet sunk with ${nextShots} shots left!`);
                      } else if (nextShots <= 0) {
                        resolveMatch(false, `Out of torpedoes! Found ${totalHits}/5 hull segments.`, false);
                      }
                    }}
                    className={`aspect-square rounded-xl border text-xs font-black transition ${!isRev
                        ? 'bg-[#121C16] border-[#26382E] text-[#8F9E94]'
                        : isShip
                          ? 'bg-[#84A98C] border-[#F4F1EA] text-[#0B120E]'
                          : 'bg-[#801830]/30 border-[#B5344F]/50 text-[#B5344F]'
                      }`}
                  >
                    {!isRev ? '·' : isShip ? 'HIT' : '×'}
                  </button>
                );
              })}
            </div>

            {/* Mini preview of your deployed fleet */}
            <div className="pt-1">
              <p className="text-[10px] uppercase tracking-wider text-[#8F9E94] mb-1.5">Your Deployed Fleet Status</p>
              <div className="mx-auto grid w-36 grid-cols-5 gap-1">
                {Array.from({ length: 25 }, (_, i) => {
                  const mine = myShips.has(i);
                  const hit = myRevealedByEnemy[i];
                  return (
                    <div
                      key={i}
                      className={`h-4 rounded-sm ${mine && hit
                          ? 'bg-[#B5344F]'
                          : mine
                            ? 'bg-[#84A98C]'
                            : hit
                              ? 'bg-[#26382E]'
                              : 'bg-[#0B120E]'
                        }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        );
      }

      case 'connect4': {
        const needed = variant.id === 'five' ? 5 : 4;
        const dropDisc = (boardCopy, col, player) => {
          for (let r = 5; r >= 0; r--) {
            if (boardCopy[r][col] === 0) {
              boardCopy[r][col] = player;
              return true;
            }
          }
          return false;
        };
        return (
          <div className="space-y-3">
            <p className="text-center text-xs text-[#8F9E94]">Tap any column to drop a Sage disc ({needed}-in-a-row to win)</p>
            <div className="grid grid-cols-7 gap-1.5 rounded-2xl bg-[#0B120E] p-2.5 border border-[#26382E]">
              {c4Board.map((row, rIdx) =>
                row.map((cell, cIdx) => (
                  <button
                    key={`${rIdx}-${cIdx}`}
                    onClick={() => {
                      if (phase !== 'playing') return;
                      const next = c4Board.map((r) => [...r]);
                      if (!dropDisc(next, cIdx, 1)) return;
                      const turnNum = c4Turns + 1;
                      setC4Turns(turnNum);
                      if (variant.id === 'popout' && turnNum % 3 === 0) {
                        dropDisc(next, (cIdx + 1) % 7, 1);
                      }
                      if (checkConnect4Win(next, 1, needed)) {
                        setC4Board(next);
                        resolveMatch(true, `Connected ${needed} Sage discs!`);
                        return;
                      }
                      const validCols = [0, 1, 2, 3, 4, 5, 6].filter((c) => next[0][c] === 0);
                      if (validCols.length === 0) {
                        setC4Board(next);
                        resolveMatch(false, 'Board full — Draw!', false);
                        return;
                      }
                      const rivalCol = validCols[Math.floor(Math.random() * validCols.length)];
                      dropDisc(next, rivalCol, 2);
                      setC4Board(next);
                      if (checkConnect4Win(next, 2, needed)) {
                        resolveMatch(false, `Rival connected ${needed} Burgundy discs!`, false);
                      }
                    }}
                    className={`aspect-square rounded-full border transition ${cell === 1
                        ? 'bg-[#84A98C] border-[#F4F1EA]'
                        : cell === 2
                          ? 'bg-[#801830] border-[#B5344F]'
                          : 'bg-[#17241D] border-[#26382E]'
                      }`}
                  />
                ))
              )}
            </div>
          </div>
        );
      }

      case 'ttt': {
        return (
          <div className="space-y-4 text-center">
            {variant.id === 'grid4' && (
              <div className="flex justify-center gap-6 text-xs font-bold">
                <span className="text-[#84A98C]">YOU: {tttPoints.you}/2</span>
                <span className="text-[#B5344F]">RIVAL: {tttPoints.rival}/2</span>
              </div>
            )}
            <div className={`grid gap-2.5 ${tttSize === 4 ? 'grid-cols-4' : 'grid-cols-3'}`}>
              {tttBoard.map((val, idx) => (
                <button
                  key={idx}
                  disabled={val !== 0 || phase !== 'playing'}
                  onClick={() => {
                    const next = [...tttBoard];
                    next[idx] = 1;
                    const youLine = checkTTTLine(next, tttSize, 1);

                    if (variant.id === 'misere') {
                      setTttBoard(next);
                      if (youLine) {
                        resolveMatch(false, 'Misère trap! You completed 3-in-a-row.', false);
                        return;
                      }
                    } else if (variant.id === 'classic3') {
                      setTttBoard(next);
                      if (youLine) {
                        resolveMatch(true, '3-in-a-row locked in!');
                        return;
                      }
                    } else if (variant.id === 'grid4' && youLine) {
                      const newPts = { ...tttPoints, you: tttPoints.you + 1 };
                      setTttPoints(newPts);
                      if (newPts.you >= 2) {
                        setTttBoard(next);
                        resolveMatch(true, 'Scored 2 lines on the 4×4 grid!');
                        return;
                      }
                      setTttBoard(Array(16).fill(0));
                      return;
                    }

                    const open = next.map((v, i) => (v === 0 ? i : -1)).filter((i) => i !== -1);
                    if (open.length === 0) {
                      setTttBoard(next);
                      resolveMatch(false, 'Grid full — Draw round!', false);
                      return;
                    }
                    let pick = open[Math.floor(Math.random() * open.length)];
                    if (variant.id === 'misere') {
                      const safeMoves = open.filter((m) => {
                        const test = [...next];
                        test[m] = 2;
                        return !checkTTTLine(test, tttSize, 2);
                      });
                      if (safeMoves.length > 0) pick = safeMoves[Math.floor(Math.random() * safeMoves.length)];
                    }
                    next[pick] = 2;
                    setTttBoard(next);

                    const rivalLine = checkTTTLine(next, tttSize, 2);
                    if (variant.id === 'misere' && rivalLine) {
                      resolveMatch(true, 'Rival was forced into 3-in-a-row — You win!');
                    } else if (variant.id === 'classic3' && rivalLine) {
                      resolveMatch(false, 'Rival completed 3-in-a-row!', false);
                    } else if (variant.id === 'grid4' && rivalLine) {
                      const newPts = { ...tttPoints, rival: tttPoints.rival + 1 };
                      setTttPoints(newPts);
                      if (newPts.rival >= 2) resolveMatch(false, 'Rival scored 2 lines first!', false);
                      else setTttBoard(Array(16).fill(0));
                    }
                  }}
                  className={`aspect-square rounded-2xl border text-2xl font-black transition ${val === 1
                      ? 'bg-[#84A98C]/25 border-[#84A98C] text-[#84A98C]'
                      : val === 2
                        ? 'bg-[#801830]/35 border-[#B5344F] text-[#B5344F]'
                        : 'bg-[#0B120E] border-[#26382E] text-[#8F9E94]'
                    }`}
                >
                  {val === 1 ? 'X' : val === 2 ? 'O' : ''}
                </button>
              ))}
            </div>
          </div>
        );
      }

      case 'tug':
        return (
          <div className="space-y-5 text-center">
            {variant.id === 'endurance' && (
              <div className="text-xl font-black text-[#A3B18A]">HOLD TIMER: {tugTimer}s</div>
            )}
            <div className="flex justify-between text-xs font-bold uppercase">
              <span className="text-[#B5344F]">RIVAL</span>
              <span className="text-[#84A98C]">{playerName || 'YOU'} ({Math.round(tugPos)}%)</span>
            </div>
            <div className="relative h-8 w-full overflow-hidden rounded-full bg-[#0B120E] border border-[#26382E] p-1">
              <div
                className="h-full rounded-full transition-all duration-100"
                style={{ width: `${tugPos}%`, background: 'linear-gradient(90deg, #801830 0%, #84A98C 100%)' }}
              />
            </div>
            <button
              onClick={() => {
                if (phase !== 'playing') return;
                if (isPeerConnected) sendRoomEvent('TUG_PUSH');
                const step = variant.id === 'heavy' ? 4.2 : 5.5;
                setTugPos((p) => {
                  const next = Math.min(100, p + step);
                  if (next >= 95 && variant.id !== 'endurance') {
                    resolveMatch(true, 'Core pulled into your Sage Zone!');
                  }
                  return next;
                });
              }}
              className="w-full rounded-2xl bg-[#84A98C] py-8 text-xl font-black tracking-wider text-[#0B120E] active:scale-95 transition"
            >
              TAP TO PULL!
            </button>
          </div>
        );

      case 'chain': {
        const threshold = variant.id === 'volatile' ? 2 : 3;
        return (
          <div className="space-y-3">
            <p className="text-center text-xs text-[#8F9E94]">Detonates at {threshold} orbs</p>
            <div className="grid grid-cols-4 gap-2">
              {chainGrid.map((cell, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    if (phase !== 'playing') return;
                    const next = chainGrid.map((c) => ({ ...c }));
                    next[idx].owner = 1;
                    next[idx].count += 1;
                    if (next[idx].count >= threshold) {
                      next[idx].count = 1;
                      const neighbors = [idx - 1, idx + 1, idx - 4, idx + 4].filter(
                        (n) => n >= 0 && n < 16 && !(idx % 4 === 0 && n === idx - 1) && !(idx % 4 === 3 && n === idx + 1)
                      );
                      neighbors.forEach((n) => {
                        next[n].owner = 1;
                        next[n].count = Math.min(threshold - 1, next[n].count + 1);
                      });
                    }
                    const open = next.map((c, i) => (c.owner !== 1 ? i : -1)).filter((i) => i !== -1);
                    if (open.length > 0) {
                      const pick = open[Math.floor(Math.random() * open.length)];
                      next[pick].owner = 2;
                      next[pick].count = 1;
                    }
                    const t = chainTurns + 1;
                    setChainTurns(t);
                    setChainGrid(next);

                    const sageCount = next.filter((c) => c.owner === 1).length;
                    const rivalCount = next.filter((c) => c.owner === 2).length;
                    if (variant.id === 'wipeout' && t >= 3 && rivalCount === 0) {
                      resolveMatch(true, 'Total wipeout of Burgundy cells!');
                    } else if (sageCount >= (variant.id === 'volatile' ? 11 : 10)) {
                      resolveMatch(true, `Controlled ${sageCount}/16 cells!`);
                    }
                  }}
                  className={`flex h-16 items-center justify-center rounded-xl border font-bold ${cell.owner === 1
                      ? 'border-[#84A98C] bg-[#84A98C]/25 text-[#F4F1EA]'
                      : cell.owner === 2
                        ? 'border-[#B5344F] bg-[#801830]/35 text-[#F4F1EA]'
                        : 'border-[#26382E] bg-[#0B120E] text-[#8F9E94]'
                    }`}
                >
                  {'●'.repeat(cell.count) || '·'}
                </button>
              ))}
            </div>
          </div>
        );
      }

      case 'tank':
        return (
          <div className="space-y-4">
            <div className="flex justify-between rounded-xl bg-[#0B120E] p-3.5 border border-[#26382E] text-xs">
              <div>
                <p className="text-[#8F9E94]">TARGET</p>
                <p className="text-lg font-black text-[#B5344F]">{targetDist}m</p>
              </div>
              {wind !== 0 && (
                <div>
                  <p className="text-[#8F9E94]">WIND</p>
                  <p className="text-lg font-black text-[#A3B18A]">{wind > 0 ? `+${wind}m` : `${wind}m`}</p>
                </div>
              )}
              <div className="text-right">
                <p className="text-[#8F9E94]">LAST SHOT</p>
                <p className="text-lg font-black text-[#84A98C]">{lastShot !== null ? `${lastShot}m` : '—'}</p>
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1"><span>Angle</span><span>{angle}°</span></div>
              <input type="range" min="15" max="75" value={angle} onChange={(e) => setAngle(Number(e.target.value))} className="w-full accent-[#84A98C]" />
            </div>
            <div>
              <div className="flex justify-between text-xs mb-1"><span>Power</span><span>{power}%</span></div>
              <input type="range" min="20" max="100" value={power} onChange={(e) => setPower(Number(e.target.value))} className="w-full accent-[#B5344F]" />
            </div>
            <button
              onClick={() => {
                const rad = (angle * Math.PI) / 180;
                const dist = Math.round((power * power * Math.sin(2 * rad)) / 100) + wind;
                setLastShot(dist);
                const tol = variant.id === 'twohit' ? 9 : variant.id === 'windy' ? 6 : 7;
                if (Math.abs(dist - targetDist) <= tol) {
                  if (variant.id === 'twohit' && bunkerHits === 0) {
                    setBunkerHits(1);
                    setStatusText('Armor cracked! 1 more hit needed.');
                  } else {
                    resolveMatch(true, `Direct hit at ${dist}m!`);
                  }
                }
              }}
              className="w-full rounded-xl bg-[#801830] border border-[#B5344F] py-3.5 font-bold text-[#F4F1EA]"
            >
              {variant.id === 'twohit' ? `FIRE (${bunkerHits}/2 HITS)` : 'FIRE SHELL'}
            </button>
          </div>
        );

      case 'wavelength':
        return (
          <div className="space-y-4 text-center">
            <div className="rounded-xl bg-[#0B120E] p-4 border border-[#26382E]">
              <p className="text-[11px] uppercase text-[#8F9E94]">Spectrum Clue</p>
              <p className="mt-1 text-sm font-bold text-[#A3B18A]">{waveClues[waveClueIdx]}</p>
            </div>
            <p className="text-3xl font-black">{waveGuess}%</p>
            <input type="range" min="0" max="100" value={waveGuess} onChange={(e) => setWaveGuess(Number(e.target.value))} className="w-full accent-[#84A98C]" />
            <button
              onClick={() => {
                const tol = variant.id === 'narrow' ? 8 : variant.id === 'tworound' ? 16 : 15;
                if (Math.abs(waveGuess - waveTarget) <= tol) {
                  if (variant.id === 'tworound' && waveHits === 0) {
                    setWaveHits(1);
                    setWaveTarget(15 + Math.floor(Math.random() * 70));
                    setWaveClueIdx((waveClueIdx + 1) % waveClues.length);
                  } else {
                    resolveMatch(true, `Locked! Target was ${waveTarget}%`);
                  }
                } else {
                  resolveMatch(false, `Missed! Target was ${waveTarget}%`, false);
                }
              }}
              className="w-full rounded-xl bg-[#84A98C] py-3.5 font-bold text-[#0B120E]"
            >
              {variant.id === 'tworound' ? `LOCK (${waveHits}/2)` : 'LOCK FREQUENCY'}
            </button>
          </div>
        );

      case 'bomb': {
        const expectedList = variant.id === 'reverse' ? [...wireOrder].reverse() : wireOrder;
        return (
          <div className="space-y-4 text-center">
            <div className="text-3xl font-black text-[#B5344F]">00:{bombTime.toString().padStart(2, '0')}</div>
            <p className="text-xs text-[#8F9E94]">
              Printed Order: <span className="font-bold text-[#F4F1EA]">{wireOrder.join(' → ')}</span>
              {variant.id === 'reverse' && <span className="block text-[#B5344F] font-bold mt-1">(CUT IN REVERSE!)</span>}
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              {['SAGE', 'BURGUNDY', 'CREAM', 'SLATE'].map((w) => {
                const isCut = cutWires.includes(w);
                return (
                  <button
                    key={w}
                    disabled={isCut}
                    onClick={() => {
                      if (w !== expectedList[cutWires.length]) {
                        resolveMatch(false, `Wrong wire! Expected ${expectedList[cutWires.length]}.`, false);
                        return;
                      }
                      const next = [...cutWires, w];
                      setCutWires(next);
                      if (next.length === 4) resolveMatch(true, 'Bomb defused!');
                    }}
                    className={`rounded-xl py-4 font-bold border ${isCut ? 'border-[#26382E] bg-[#0B120E] text-[#8F9E94] line-through' : 'border-[#84A98C]/50 bg-[#121C16] text-[#F4F1EA]'
                      }`}
                  >
                    {w}
                  </button>
                );
              })}
            </div>
          </div>
        );
      }

      case 'quickdraw':
        return (
          <button
            onClick={() => {
              if (drawState === 'wait') {
                resolveMatch(false, 'False start! Tapped before Sage flash.', false);
                return;
              }
              const reaction = Date.now() - goTimestamp;
              const limit = variant.id === 'hairtrigger' ? 300 : variant.id === 'best2' ? 450 : 420;
              if (reaction <= limit) {
                if (variant.id === 'best2' && drawWins === 0) {
                  setDrawWins(1);
                } else {
                  resolveMatch(true, `Lightning draw: ${reaction}ms!`);
                }
              } else {
                resolveMatch(false, `Too slow (${reaction}ms — needed <${limit}ms).`, false);
              }
            }}
            className={`w-full rounded-2xl py-16 text-xl font-black transition ${drawState === 'go' ? 'bg-[#84A98C] text-[#0B120E]' : 'bg-[#801830]/40 border border-[#B5344F] text-[#F4F1EA]'
              }`}
          >
            {drawState === 'go' ? 'STRIKE NOW!' : `HOLD STEADY... ${variant.id === 'best2' ? `(${drawWins}/2)` : ''}`}
          </button>
        );

      case 'memory': {
        const expectedOrder = variant.id === 'reverse' ? [...seq].reverse() : seq;
        return (
          <div className="space-y-4 text-center">
            <p className="text-xs text-[#8F9E94]">
              {variant.id === 'reverse' ? 'Tap sequence in REVERSE' : 'Repeat sequence'} ({userSeq.length}/{seqLen})
            </p>
            <div className="grid grid-cols-2 gap-3">
              {[0, 1, 2, 3].map((pad) => (
                <button
                  key={pad}
                  onClick={() => {
                    if (phase !== 'playing' || seq.length === 0) return;
                    if (pad !== expectedOrder[userSeq.length]) {
                      resolveMatch(false, 'Incorrect node!', false);
                      return;
                    }
                    const next = [...userSeq, pad];
                    setUserSeq(next);
                    if (next.length === seqLen) resolveMatch(true, 'Sequence decrypted!');
                  }}
                  className={`h-24 rounded-2xl border font-bold transition ${litPad === pad ? 'bg-[#84A98C] text-[#0B120E]' : 'bg-[#121C16] border-[#26382E] text-[#F4F1EA]'
                    }`}
                >
                  NODE 0{pad + 1}
                </button>
              ))}
            </div>
          </div>
        );
      }

      case 'cipher': {
        const maxTries = variant.id === 'tries7' ? 7 : 5;
        return (
          <div className="space-y-4 text-center">
            <p className="text-xs text-[#8F9E94]">
              {variant.id === 'even' ? 'EVEN code (100–998)' : 'Code (100–999)'} • {maxTries - cipherHints.length} tries left
            </p>
            <div className="flex gap-2">
              <input
                type="number"
                value={cipherInput}
                onChange={(e) => setCipherInput(e.target.value)}
                placeholder="100–999"
                className="w-full rounded-xl bg-[#0B120E] border border-[#26382E] px-4 py-3 text-center text-lg font-bold text-[#F4F1EA]"
              />
              <button
                onClick={() => {
                  const val = Number(cipherInput);
                  if (!val || val < 100 || val > 999) return;
                  if (val === secretCode) {
                    resolveMatch(true, `Vault cracked: ${secretCode}!`);
                    return;
                  }
                  const nextHints = [val < secretCode ? `${val} → TOO LOW` : `${val} → TOO HIGH`, ...cipherHints];
                  setCipherHints(nextHints);
                  setCipherInput('');
                  if (nextHints.length >= maxTries) resolveMatch(false, `Lockout! Code was ${secretCode}.`, false);
                }}
                className="rounded-xl bg-[#84A98C] px-5 font-bold text-[#0B120E]"
              >
                TRY
              </button>
            </div>
            <div className="space-y-1 text-xs text-[#A3B18A]">
              {cipherHints.map((h, i) => (
                <div key={i} className="rounded-lg bg-[#0B120E] py-1.5 border border-[#26382E]">{h}</div>
              ))}
            </div>
          </div>
        );
      }

      case 'rps': {
        const targetPts = variant.id === 'bo3' ? 2 : 3;
        return (
          <div className="space-y-4 text-center">
            <div className="flex justify-around rounded-xl bg-[#0B120E] p-3 border border-[#26382E]">
              <div><p className="text-[11px] text-[#8F9E94]">YOU</p><p className="text-2xl font-black text-[#84A98C]">{rpsScore.you}/{targetPts}</p></div>
              <div><p className="text-[11px] text-[#8F9E94]">RIVAL</p><p className="text-2xl font-black text-[#B5344F]">{rpsScore.rival}/{targetPts}</p></div>
            </div>
            <p className="text-xs text-[#F4F1EA]">{rpsScore.log}</p>
            <div className="grid grid-cols-3 gap-2">
              {['CLASH', 'SHIELD', 'BREACH'].map((move) => (
                <button
                  key={move}
                  onClick={() => {
                    const moves = ['CLASH', 'SHIELD', 'BREACH'];
                    const rivalMove = moves[Math.floor(Math.random() * 3)];
                    let { you, rival } = rpsScore;
                    let msg = `Both chose ${move}`;
                    if (
                      (move === 'CLASH' && rivalMove === 'BREACH') ||
                      (move === 'SHIELD' && rivalMove === 'CLASH') ||
                      (move === 'BREACH' && rivalMove === 'SHIELD')
                    ) {
                      const bonus = variant.id === 'breach2x' && move === 'BREACH' ? 2 : 1;
                      you += bonus;
                      msg = `${move} beats ${rivalMove} (+${bonus})!`;
                    } else if (move !== rivalMove) {
                      const bonus = variant.id === 'breach2x' && rivalMove === 'BREACH' ? 2 : 1;
                      rival += bonus;
                      msg = `${rivalMove} counters ${move} (+${bonus})!`;
                    }
                    setRpsScore({ you, rival, log: msg });
                    if (you >= targetPts) resolveMatch(true, msg);
                    else if (rival >= targetPts) resolveMatch(false, msg, false);
                  }}
                  className="rounded-xl bg-[#121C16] border border-[#84A98C]/40 py-4 text-xs font-bold text-[#F4F1EA]"
                >
                  {move}
                </button>
              ))}
            </div>
          </div>
        );
      }

      default:
        return null;
    }
  };

  return (
    <div className="rounded-3xl border border-[#26382E] bg-[#17241D] p-5 shadow-xl space-y-4">
      <div className="flex items-center justify-between">
        <button
          onClick={onExit}
          className="flex items-center gap-1.5 rounded-xl bg-[#0B120E] px-3 py-2 text-xs font-semibold text-[#8F9E94] hover:text-[#F4F1EA]"
        >
          <ArrowLeft className="h-4 w-4" /> Lobby
        </button>

        <button
          onClick={() => setShowRules((r) => !r)}
          className="flex items-center gap-1.5 rounded-xl bg-[#0B120E] border border-[#26382E] px-3 py-2 text-xs font-semibold text-[#A3B18A]"
        >
          <BookOpen className="h-3.5 w-3.5" />
          Rules
          {showRules ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      <div className="rounded-2xl bg-[#0B120E] border border-[#26382E] p-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#B5344F]">
            MODE: {variant.name}
          </span>
          <button
            onClick={onSwitchVariant}
            className="flex items-center gap-1 text-[11px] font-semibold text-[#84A98C] hover:underline"
          >
            <Shuffle className="h-3 w-3" /> Switch Mode
          </button>
        </div>
        <p className="mt-1 text-xs font-medium text-[#F4F1EA]">{variant.targetText}</p>
      </div>

      {showRules && (
        <div className="rounded-2xl bg-[#121C16] border border-[#84A98C]/30 p-3.5 text-xs space-y-1.5">
          <p className="font-bold text-[#84A98C] uppercase tracking-wider">How to Play — {game.title}</p>
          <ul className="list-disc pl-4 space-y-1 text-[#D7DDD9]">
            {game.rules.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </div>
      )}

      {phase !== 'playing' ? (
        <div
          className={`rounded-2xl p-6 text-center border ${phase === 'won' ? 'bg-[#84A98C]/20 border-[#84A98C]' : 'bg-[#801830]/25 border-[#B5344F]'
            }`}
        >
          <p className="text-2xl font-black">{phase === 'won' ? 'VICTORY' : 'ROUND LOST'}</p>
          <p className="mt-1 text-xs text-[#D7DDD9]">{statusText}</p>
        </div>
      ) : (
        renderGameBody()
      )}
    </div>
  );
}

// ============================================================================
// MAIN APPLICATION
// ============================================================================
export default function App() {
  const savedProfile = useMemo(() => {
    try {
      const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }, []);

  const playerIdRef = useRef(
    savedProfile?.playerId || `p_${Math.random().toString(36).slice(2, 9)}`
  );
  const roomRef = useRef(null);

  const [onboarded, setOnboarded] = useState(() => Boolean(savedProfile?.playerName));
  const [playerName, setPlayerName] = useState(() => savedProfile?.playerName || '');
  const [dobMonth, setDobMonth] = useState(() => savedProfile?.dobMonth || '12');
  const [dobDay, setDobDay] = useState(() => savedProfile?.dobDay || '15');
  const [dobYear, setDobYear] = useState(() => savedProfile?.dobYear || '2003');

  // Stealth 5-tap secret creator drawer
  const [logoTaps, setLogoTaps] = useState(0);
  const [showSecretDrawer, setShowSecretDrawer] = useState(false);
  const [targetMonth, setTargetMonth] = useState(DEFAULT_BIRTHDAY_CONFIG.targetMonth);
  const [targetDay, setTargetDay] = useState(DEFAULT_BIRTHDAY_CONFIG.targetDay);
  const [recipientLabel, setRecipientLabel] = useState(DEFAULT_BIRTHDAY_CONFIG.recipientName);
  const [customBirthdayNote, setCustomBirthdayNote] = useState(DEFAULT_BIRTHDAY_CONFIG.customNote);

  // Live 2-Phone Room Sync state
  const [roomCode, setRoomCode] = useState(() => generateRoomCode());
  const [joinInput, setJoinInput] = useState('');
  const [roomStatus, setRoomStatus] = useState('CONNECTING');
  const [peerName, setPeerName] = useState('');
  const [incomingEvent, setIncomingEvent] = useState(null);
  const [copied, setCopied] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [variantIndices, setVariantIndices] = useState(() =>
    Object.fromEntries(GAMES.map((g) => [g.id, 0]))
  );
  const [expandedRuleId, setExpandedRuleId] = useState(null);
  const [activeGame, setActiveGame] = useState(null);
  const [sessionKey, setSessionKey] = useState(0);

  // Persistent local wins (survives page refresh without needing a database)
  const [wins, setWins] = useState(() => {
    const saved = localStorage.getItem('duo_arcade_wins');
    return saved ? Number(saved) : 0;
  });
  const [showSurprise, setShowSurprise] = useState(false);
  const [surpriseTriggeredOnce, setSurpriseTriggeredOnce] = useState(false);

  const isBirthdayMatch =
    dobMonth === targetMonth && dobDay.padStart(2, '0') === targetDay.padStart(2, '0');

  // Connect / Reconnect Supabase Realtime channel whenever roomCode or onboarded changes
  useEffect(() => {
    if (!onboarded) return;
    if (roomRef.current) roomRef.current.leave();

    const room = joinGameRoom(
      roomCode,
      playerIdRef.current,
      (payload) => {
        setIncomingEvent(payload);

        if (payload.type === 'PEER_HELLO') {
          setPeerName(payload.name || 'Rival');
          room.sendEvent('PEER_ACK', { name: playerName || 'Player' });
        } else if (payload.type === 'PEER_ACK') {
          setPeerName(payload.name || 'Rival');
        } else if (payload.type === 'START_GAME') {
          const found = GAMES.find((g) => g.id === payload.gameId);
          if (found) {
            setVariantIndices((prev) => ({ ...prev, [found.id]: payload.variantIdx ?? 0 }));
            setSessionKey((k) => k + 1);
            setActiveGame(found);
          }
        } else if (payload.type === 'TRIGGER_SURPRISE') {
          setShowSurprise(true);
        }
      },
      (status) => {
        setRoomStatus(status);
        if (status === 'SUBSCRIBED') {
          room.sendEvent('PEER_HELLO', { name: playerName || 'Player' });
        }
      }
    );

    roomRef.current = room;
    return () => room.leave();
  }, [roomCode, onboarded]);

  const handleSecretLogoTap = () => {
    const next = logoTaps + 1;
    if (next >= 5) {
      setShowSecretDrawer((s) => !s);
      setLogoTaps(0);
    } else {
      setLogoTaps(next);
    }
  };

  const launchGame = (gameObj, customVarIdx) => {
    const idx = customVarIdx !== undefined ? customVarIdx : variantIndices[gameObj.id];
    setSessionKey((k) => k + 1);
    setActiveGame(gameObj);
    roomRef.current?.sendEvent('START_GAME', { gameId: gameObj.id, variantIdx: idx });
  };

  const cycleGameVariant = (gameId, total) => {
    setVariantIndices((prev) => {
      const nextIdx = (prev[gameId] + 1) % total;
      return { ...prev, [gameId]: nextIdx };
    });
    setSessionKey((k) => k + 1);
  };

  const handleEnterArena = (e) => {
    e?.preventDefault();
    const cleanName = playerName.trim();
    if (!cleanName) return;

    try {
      localStorage.setItem(
        PROFILE_STORAGE_KEY,
        JSON.stringify({
          playerId: playerIdRef.current,
          playerName: cleanName,
          dobMonth,
          dobDay,
          dobYear,
        })
      );
      navigator.storage?.persist?.();
    } catch (err) {
      console.error('Failed to save profile:', err);
    }

    setPlayerName(cleanName);
    setOnboarded(true);
  };

  const launchRandomRound = () => {
    const pick = GAMES[Math.floor(Math.random() * GAMES.length)];
    const randVar = Math.floor(Math.random() * pick.variants.length);
    setVariantIndices((prev) => ({ ...prev, [pick.id]: randVar }));
    launchGame(pick, randVar);
  };

  const handleGameComplete = (didWin) => {
    setActiveGame(null);
    if (didWin) {
      const nextWins = wins + 1;
      setWins(nextWins);
      localStorage.setItem('duo_arcade_wins', String(nextWins));
      if (nextWins >= 3 && isBirthdayMatch && !surpriseTriggeredOnce) {
        setSurpriseTriggeredOnce(true);
        roomRef.current?.sendEvent('TRIGGER_SURPRISE');
        setTimeout(() => setShowSurprise(true), 250);
      }
    }
  };

  const filteredGames = useMemo(() => {
    if (selectedCategory === 'ALL') return GAMES;
    return GAMES.filter((g) => g.category === selectedCategory);
  }, [selectedCategory]);

  // --------------------------------------------------------------------------
  // VIEW 1: STEALTH ONBOARDING
  // --------------------------------------------------------------------------
  if (!onboarded) {
    return (
      <div className="min-h-screen bg-[#0B120E] text-[#F4F1EA] flex flex-col justify-center p-5">
        <div className="mx-auto w-full max-w-md rounded-3xl border border-[#26382E] bg-[#121C16] p-6 shadow-2xl">
          <div onClick={handleSecretLogoTap} className="flex items-center gap-2.5 cursor-pointer select-none">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#84A98C]/20 border border-[#84A98C]/50 text-[#84A98C]">
              <Swords className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight text-[#F4F1EA]">DUO ARCADE</h1>
              <p className="text-[11px] text-[#8F9E94]">2-Player Dynamic Arena</p>
            </div>
          </div>

          {showSecretDrawer && (
            <div className="mt-4 rounded-2xl border border-[#B5344F]/50 bg-[#1B1216] p-4 space-y-2.5 text-xs">
              <p className="font-bold text-[#B5344F] uppercase">Hidden Birthday Config</p>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={targetMonth}
                  onChange={(e) => setTargetMonth(e.target.value)}
                  className="rounded-lg bg-[#0B120E] border border-[#26382E] p-2 text-[#F4F1EA]"
                >
                  {MONTHS.map((m) => (
                    <option key={m.val} value={m.val}>{m.label}</option>
                  ))}
                </select>
                <input
                  type="number"
                  min="1"
                  max="31"
                  value={targetDay}
                  onChange={(e) => setTargetDay(e.target.value)}
                  className="rounded-lg bg-[#0B120E] border border-[#26382E] p-2 text-[#F4F1EA]"
                />
              </div>
              <input
                type="text"
                placeholder="Recipient Name"
                value={recipientLabel}
                onChange={(e) => setRecipientLabel(e.target.value)}
                className="w-full rounded-lg bg-[#0B120E] border border-[#26382E] p-2 text-[#F4F1EA]"
              />
              <textarea
                rows={2}
                value={customBirthdayNote}
                onChange={(e) => setCustomBirthdayNote(e.target.value)}
                className="w-full rounded-lg bg-[#0B120E] border border-[#26382E] p-2 text-[#F4F1EA]"
              />
            </div>
          )}

          <div className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#8F9E94]">
                Player Callsign
              </label>
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Enter your tag..."
                className="mt-1.5 w-full rounded-xl bg-[#0B120E] border border-[#26382E] px-4 py-3 text-sm text-[#F4F1EA] focus:outline-none focus:border-[#84A98C]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-[#8F9E94]">
                Age Verification (Date of Birth)
              </label>
              <div className="mt-1.5 grid grid-cols-3 gap-2">
                <select
                  value={dobMonth}
                  onChange={(e) => setDobMonth(e.target.value)}
                  className="rounded-xl bg-[#0B120E] border border-[#26382E] px-3 py-3 text-sm text-[#F4F1EA]"
                >
                  {MONTHS.map((m) => (
                    <option key={m.val} value={m.val}>{m.label}</option>
                  ))}
                </select>
                <select
                  value={dobDay}
                  onChange={(e) => setDobDay(e.target.value)}
                  className="rounded-xl bg-[#0B120E] border border-[#26382E] px-3 py-3 text-sm text-[#F4F1EA]"
                >
                  {Array.from({ length: 31 }, (_, i) => {
                    const d = String(i + 1).padStart(2, '0');
                    return <option key={d} value={d}>{i + 1}</option>;
                  })}
                </select>
                <select
                  value={dobYear}
                  onChange={(e) => setDobYear(e.target.value)}
                  className="rounded-xl bg-[#0B120E] border border-[#26382E] px-3 py-3 text-sm text-[#F4F1EA]"
                >
                  {Array.from({ length: 35 }, (_, i) => {
                    const y = String(2010 - i);
                    return <option key={y} value={y}>{y}</option>;
                  })}
                </select>
              </div>
              <p className="mt-1.5 text-[11px] text-[#8F9E94]">
                Required for competitive matchmaking & region sync.
              </p>
            </div>

            <button
              onClick={handleEnterArena}
              className="w-full rounded-xl bg-[#84A98C] py-3.5 text-sm font-extrabold tracking-wide text-[#0B120E] shadow-lg active:scale-[0.98]"
            >
              ENTER ARENA
            </button>
          </div>
        </div>
      </div>
    );
  }

  // --------------------------------------------------------------------------
  // VIEW 2: LOBBY & DYNAMIC GAMES
  // --------------------------------------------------------------------------
  return (
    <div className="min-h-screen bg-[#0B120E] text-[#F4F1EA] pb-12">
      {showSurprise && (
        <BirthdayTakeover
          recipientName={recipientLabel || playerName}
          customNote={customBirthdayNote}
          onDismiss={() => setShowSurprise(false)}
        />
      )}

      <header className="sticky top-0 z-30 border-b border-[#26382E] bg-[#0B120E]/90 backdrop-blur-md px-4 py-3.5">
        <div className="mx-auto flex max-w-md items-center justify-between">
          <div onClick={handleSecretLogoTap} className="flex items-center gap-2.5 cursor-pointer select-none">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#84A98C]/20 border border-[#84A98C]/40 text-[#84A98C]">
              <Swords className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-black tracking-wide text-[#F4F1EA]">DUO ARCADE</h1>
              <p className="text-[11px] text-[#8F9E94]">
                {playerName || 'Player 1'} {peerName ? `vs ${peerName}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={launchRandomRound}
              className="flex items-center gap-1 rounded-full bg-[#801830]/35 border border-[#B5344F]/50 px-3 py-1.5 text-xs font-bold text-[#F4F1EA] active:scale-95"
            >
              <Shuffle className="h-3.5 w-3.5 text-[#B5344F]" />
              Random
            </button>
            <div className="flex items-center gap-1.5 rounded-full bg-[#17241D] border border-[#26382E] px-3 py-1.5 text-xs font-bold">
              <Trophy className="h-3.5 w-3.5 text-[#84A98C]" />
              <span>{wins}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-md px-4 pt-5 space-y-5">
        {showSecretDrawer && (
          <div className="rounded-2xl border border-[#B5344F]/50 bg-[#1B1216] p-4 space-y-2.5 text-xs">
            <div className="flex justify-between items-center">
              <span className="font-bold text-[#B5344F] uppercase">Hidden Creator Panel</span>
              <div className="flex gap-1.5">
                <button
                  onClick={() => {
                    setWins(0);
                    localStorage.setItem('duo_arcade_wins', '0');
                    setSurpriseTriggeredOnce(false);
                  }}
                  className="rounded-lg bg-[#0B120E] border border-[#26382E] px-2 py-1 text-[#8F9E94]"
                >
                  Reset Wins
                </button>
                <button onClick={() => setShowSurprise(true)} className="rounded-lg bg-[#801830] px-2.5 py-1 font-bold">
                  Test Surprise
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={targetMonth}
                onChange={(e) => setTargetMonth(e.target.value)}
                className="rounded-lg bg-[#0B120E] border border-[#26382E] p-2 text-[#F4F1EA]"
              >
                {MONTHS.map((m) => (
                  <option key={m.val} value={m.val}>{m.label}</option>
                ))}
              </select>
              <input
                type="number"
                value={targetDay}
                onChange={(e) => setTargetDay(e.target.value)}
                className="rounded-lg bg-[#0B120E] border border-[#26382E] p-2 text-[#F4F1EA]"
              />
            </div>
          </div>
        )}

        {/* Live 2-Phone Room Sync Card */}
        <section className="rounded-3xl border border-[#26382E] bg-[#121C16] p-4 shadow-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Wifi className={`h-4 w-4 ${peerName ? 'text-[#84A98C]' : 'text-[#8F9E94]'}`} />
              <span className="text-xs font-bold uppercase tracking-wider text-[#8F9E94]">
                2-Phone Live Room
              </span>
            </div>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${peerName
                  ? 'bg-[#84A98C]/20 text-[#84A98C]'
                  : roomStatus === 'SUBSCRIBED'
                    ? 'bg-[#A3B18A]/15 text-[#A3B18A]'
                    : 'bg-[#801830]/25 text-[#B5344F]'
                }`}
            >
              {peerName
                ? `LINKED: ${peerName}`
                : roomStatus === 'SUBSCRIBED'
                  ? 'READY FOR P2'
                  : hasSupabaseConfig
                    ? roomStatus
                    : 'SOLO / ADD .ENV'}
            </span>
          </div>

          <div className="mt-3 flex items-center justify-between gap-2 rounded-2xl bg-[#0B120E] border border-[#26382E] p-3">
            <div>
              <p className="text-[10px] uppercase tracking-widest text-[#8F9E94]">Room Code</p>
              <p className="text-2xl font-black tracking-[0.22em] text-[#F4F1EA]">{roomCode}</p>
            </div>
            <div className="flex gap-1.5">
              <button
                onClick={() => {
                  navigator.clipboard?.writeText(roomCode);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
                className="flex items-center gap-1 rounded-xl bg-[#17241D] border border-[#26382E] px-3 py-2 text-xs font-semibold text-[#F4F1EA]"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#84A98C]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
              <button
                onClick={() => {
                  setPeerName('');
                  setRoomCode(generateRoomCode());
                }}
                className="rounded-xl bg-[#17241D] border border-[#26382E] p-2 text-[#8F9E94]"
                title="New Room"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mt-2.5 flex gap-2">
            <input
              type="text"
              maxLength={4}
              value={joinInput}
              onChange={(e) => setJoinInput(e.target.value.toUpperCase())}
              placeholder="ENTER FRIEND'S 4-LETTER CODE"
              className="w-full rounded-xl bg-[#0B120E] border border-[#26382E] px-3 py-2 text-xs font-bold uppercase tracking-widest text-[#F4F1EA]"
            />
            <button
              onClick={() => {
                if (joinInput.length === 4) {
                  setPeerName('');
                  setRoomCode(joinInput);
                  setJoinInput('');
                }
              }}
              className="rounded-xl bg-[#801830] border border-[#B5344F]/60 px-4 py-2 text-xs font-bold text-[#F4F1EA]"
            >
              JOIN
            </button>
          </div>
        </section>

        {activeGame ? (
          <MiniGameArena
            key={`${activeGame.id}-${variantIndices[activeGame.id]}-${sessionKey}`}
            game={activeGame}
            variant={activeGame.variants[variantIndices[activeGame.id]]}
            playerName={playerName}
            isPeerConnected={Boolean(peerName)}
            sendRoomEvent={(type, data) => roomRef.current?.sendEvent(type, data)}
            incomingEvent={incomingEvent}
            onFinish={handleGameComplete}
            onExit={() => setActiveGame(null)}
            onSwitchVariant={() => cycleGameVariant(activeGame.id, activeGame.variants.length)}
          />
        ) : (
          <>
            <div className="flex gap-2 overflow-x-auto pb-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${selectedCategory === cat
                      ? 'bg-[#84A98C] text-[#0B120E]'
                      : 'bg-[#121C16] border border-[#26382E] text-[#8F9E94]'
                    }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-3.5">
              {filteredGames.map((g, idx) => {
                const Icon = g.icon;
                const currentVar = g.variants[variantIndices[g.id]];
                const isBurgundy = idx % 2 === 1;
                const rulesOpen = expandedRuleId === g.id;

                return (
                  <div
                    key={g.id}
                    className="rounded-2xl border border-[#26382E] bg-[#121C16] p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div
                          className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border ${isBurgundy
                              ? 'bg-[#801830]/25 border-[#B5344F]/50 text-[#B5344F]'
                              : 'bg-[#84A98C]/20 border-[#84A98C]/40 text-[#84A98C]'
                            }`}
                        >
                          <Icon className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h3 className="text-sm font-bold text-[#F4F1EA]">{g.title}</h3>
                            <span className="rounded bg-[#0B120E] px-1.5 py-0.5 text-[10px] font-semibold text-[#8F9E94]">
                              {g.category}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-[#8F9E94]">{g.desc}</p>
                        </div>
                      </div>

                      <button
                        onClick={() => launchGame(g)}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#84A98C] text-[#0B120E] shadow active:scale-95"
                      >
                        <Play className="h-4 w-4 fill-current" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0B120E] border border-[#26382E] px-3 py-2 text-xs">
                      <button
                        onClick={() => cycleGameVariant(g.id, g.variants.length)}
                        className="flex items-center gap-1.5 text-left font-semibold text-[#A3B18A] hover:text-[#F4F1EA]"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5 shrink-0 text-[#B5344F]" />
                        <span>{currentVar.name}</span>
                      </button>

                      <button
                        onClick={() => setExpandedRuleId(rulesOpen ? null : g.id)}
                        className="flex items-center gap-1 text-[11px] font-semibold text-[#8F9E94] hover:text-[#F4F1EA]"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Rules
                      </button>
                    </div>

                    {rulesOpen && (
                      <div className="rounded-xl bg-[#17241D] border border-[#26382E] p-3 text-xs space-y-1.5">
                        <p className="font-bold text-[#84A98C]">
                          Win Goal ({currentVar.name}): <span className="font-normal text-[#F4F1EA]">{currentVar.targetText}</span>
                        </p>
                        <ul className="list-disc pl-4 space-y-1 text-[#8F9E94]">
                          {g.rules.map((r, rIndex) => (
                            <li key={rIndex}>{r}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </main>
    </div>
  );
}