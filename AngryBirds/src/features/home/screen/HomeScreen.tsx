import AsyncStorage from '@react-native-async-storage/async-storage';
import { Audio } from 'expo-av';
import Matter from 'matter-js';
import React, { useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  LogBox,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { GameEngine } from 'react-native-game-engine';

import { GameEntities, GameEvent, PhysicsSettings } from '../../types/types';
import Background from '../Background';
import Bird from '../Bird';
import Pipe from '../Pipe';
import { BackgroundSystem, Physics } from '../systems';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
LogBox.ignoreLogs(['pointerEvents is deprecated']);

type GameStatus = 'menu' | 'level_select' | 'playing' | 'gameover';

const MAX_LEVELS = 10;
const XP_PER_LEVEL = 10;
const API_URL = 'http://192.168.8.34:3000'; 

const HomeScreen: React.FC = () => {
  const [running, setRunning] = useState(false);
  const [gameStatus, setGameStatus] = useState<GameStatus>('menu');
  const [xp, setXp] = useState(0);
  const [level, setLevel] = useState(1);
  const [selectedLevel, setSelectedLevel] = useState(1);
  const [highestLevel, setHighestLevel] = useState(1);
  const [globalHighScores, setGlobalHighScores] = useState<any>(null);
  const [showLevelUp, setShowLevelUp] = useState(false); // New Level Up UI state

  const gameEngineRef = useRef<any>(null);
  const wingSound = useRef<Audio.Sound | null>(null);
  const hitSound = useRef<Audio.Sound | null>(null);

  useEffect(() => {
    loadProgress();
    loadSounds();
    fetchGlobalScores();
    return () => {
      wingSound.current?.unloadAsync();
      hitSound.current?.unloadAsync();
    };
  }, []);

  const loadProgress = async () => {
    const saved = await AsyncStorage.getItem('@highest_level');
    const lvl = saved ? parseInt(saved, 10) : 1;
    setHighestLevel(lvl);
    setSelectedLevel(lvl);
  };

  const fetchGlobalScores = async () => {
    try {
      const response = await fetch(`${API_URL}/scores`);
      const data = await response.json();
      setGlobalHighScores(data);
    } catch (e) { console.log("Backend offline"); }
  };

  const syncHighScore = async (currentScore: number) => {
    try {
      await fetch(`${API_URL}/scores`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ difficulty: `mission_${level}`, score: currentScore }),
      });
      fetchGlobalScores();
    } catch (e) { console.log("Sync failed"); }
  };

  const loadSounds = async () => {
    try {
      const { sound: wing } = await Audio.Sound.createAsync(require('../../../../assets/sounds/audio_wing.wav'));
      const { sound: hit } = await Audio.Sound.createAsync(require('../../../../assets/sounds/audio_hit.wav'));
      wingSound.current = wing;
      hitSound.current = hit;
    } catch (e) { console.log("Sound Error"); }
  };

  const getSettings = (): PhysicsSettings => ({
    pipeSpeed: 2.2 + (level * 0.4),
    gapSize: Math.max(110, 260 - (level * 15)),
    jumpForce: -8.5 - (level * 0.2),
  });

  const setupWorld = (): GameEntities => {
    const engine = Matter.Engine.create({ enableSleeping: false });
    const world = engine.world;
    world.gravity.y = 1.2;
    const settings = getSettings();

    const bird = Matter.Bodies.rectangle(SCREEN_WIDTH / 4, SCREEN_HEIGHT / 2, 40, 40, { label: 'Bird' });
    const pipeTop = Matter.Bodies.rectangle(SCREEN_WIDTH + 100, 0, 60, 300, { isStatic: true, label: 'PipeTop' });
    const pipeBottom = Matter.Bodies.rectangle(SCREEN_WIDTH + 100, SCREEN_HEIGHT, 60, 300, { isStatic: true, label: 'PipeBottom' });

    Matter.World.add(world, [bird, pipeTop, pipeBottom]);
    Matter.Events.on(engine, 'collisionStart', () => gameEngineRef.current?.dispatch({ type: 'game_over' }));

    return {
      physics: { engine, world, settings },
      Bird: { body: bird, size: [40, 40], renderer: Bird },
      PipeTop: { body: pipeTop, size: [60, 300], renderer: Pipe },
      PipeBottom: { body: pipeBottom, size: [60, 300], renderer: Pipe },
      Background: { renderer: Background },
      BackLayer: { renderer: Background },
      MidLayer: { renderer: Background },
    };
  };

  const handleEvent = (e: GameEvent) => {
    if (e.type === 'jump') wingSound.current?.replayAsync();
    if (e.type === 'score') {
      setXp((prev) => {
        const next = prev + 1;
        if (next >= XP_PER_LEVEL && level < MAX_LEVELS) {
          // Trigger Celebration
          setRunning(false);
          setShowLevelUp(true);
          const nextLvl = level + 1;
          
          AsyncStorage.setItem('@highest_level', nextLvl.toString());
          setHighestLevel(Math.max(highestLevel, nextLvl));

          setTimeout(() => {
            setShowLevelUp(false);
            setLevel(nextLvl);
            setXp(0);
            setRunning(true);
            gameEngineRef.current?.swap(setupWorld());
          }, 2000);
          return 0;
        }
        return next;
      });
    }
    if (e.type === 'game_over') {
      hitSound.current?.replayAsync();
      setRunning(false);
      setGameStatus('gameover');
      syncHighScore(xp);
    }
  };

  const startGame = (lvl: number) => {
    setXp(0);
    setLevel(lvl);
    setGameStatus('playing');
    setRunning(true);
    gameEngineRef.current?.swap(setupWorld());
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <GameEngine
        ref={(ref) => { gameEngineRef.current = ref; }}
        systems={[Physics, BackgroundSystem]}
        entities={setupWorld()}
        running={running}
        onEvent={handleEvent}
        style={styles.gameContainer}
      />

      {gameStatus === 'playing' && (
        <>
          <View style={styles.hud}>
            <Text style={styles.hudText}>MISSION {level < 10 ? `0${level}` : level}</Text>
            <View style={styles.xpTrack}>
              <View style={[styles.xpFill, { width: `${(xp / XP_PER_LEVEL) * 100}%` }]} />
            </View>
          </View>
          <TouchableOpacity style={styles.exitBtn} onPress={() => { setRunning(false); setGameStatus('menu'); }}>
            <Text style={styles.exitBtnText}>✕</Text>
          </TouchableOpacity>
        </>
      )}

      {showLevelUp && (
        <View style={styles.congratsOverlay}>
            <Text style={styles.congratsEmoji}>🚀</Text>
            <Text style={styles.congratsTitle}>MISSION COMPLETE!</Text>
            <Text style={styles.congratsSub}>PREPARING MISSION {level + 1}</Text>
        </View>
      )}

      {gameStatus === 'menu' && (
        <View style={styles.overlay}>
          <Text style={styles.title}>NEON SKY</Text>
          <TouchableOpacity style={styles.btnMain} onPress={() => startGame(highestLevel)}>
            <Text style={styles.btnMainText}>CONTINUE LVL {highestLevel}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnSec} onPress={() => setGameStatus('level_select')}>
            <Text style={styles.btnSecText}>MISSIONS</Text>
          </TouchableOpacity>
        </View>
      )}

      {gameStatus === 'level_select' && (
        <View style={styles.overlay}>
          <Text style={styles.title}>MISSIONS</Text>
          <ScrollView style={styles.list} showsVerticalScrollIndicator={false}>
            {Array.from({ length: MAX_LEVELS }, (_, i) => i + 1).map((lvl) => {
              const locked = lvl > highestLevel;
              return (
                <TouchableOpacity 
                  key={lvl} disabled={locked}
                  style={[styles.btnLvl, lvl === selectedLevel && styles.btnActive, locked && { opacity: 0.3 }]}
                  onPress={() => setSelectedLevel(lvl)}
                >
                  <Text style={styles.btnLvlText}>MISSION {lvl}</Text>
                  <Text style={styles.btnStatus}>{locked ? 'LOCKED' : 'READY'}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
          <TouchableOpacity style={styles.btnMain} onPress={() => startGame(selectedLevel)}>
            <Text style={styles.btnMainText}>LAUNCH</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnSec} onPress={() => setGameStatus('menu')}>
            <Text style={styles.btnSecText}>BACK</Text>
          </TouchableOpacity>
        </View>
      )}

      {gameStatus === 'gameover' && (
        <View style={styles.overlay}>
          <Text style={styles.title}>FAILED</Text>
          <Text style={styles.scoreText}>{xp}</Text>
          <Text style={styles.globalText}>GLOBAL BEST: {globalHighScores?.[`mission_${level}`] || '--'}</Text>
          <TouchableOpacity style={styles.btnMain} onPress={() => startGame(level)}>
            <Text style={styles.btnMainText}>RETRY</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.btnSec} onPress={() => setGameStatus('menu')}>
            <Text style={styles.btnSecText}>QUIT</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#05050a' },
  gameContainer: { flex: 1 },
  hud: { position: 'absolute', top: 55, width: '100%', alignItems: 'center' },
  hudText: { color: '#fff', fontWeight: 'bold', letterSpacing: 2, fontSize: 12 },
  xpTrack: { width: '40%', height: 4, backgroundColor: 'rgba(255,255,255,0.1)', marginTop: 8 },
  xpFill: { height: '100%', backgroundColor: '#4ecca3' },
  exitBtn: { position: 'absolute', top: 50, right: 20, width: 36, height: 36, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  exitBtnText: { color: '#fff', fontSize: 16 },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(5,5,12,0.92)', justifyContent: 'center', padding: 40 },
  congratsOverlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(78, 204, 163, 0.9)', justifyContent: 'center', alignItems: 'center', zIndex: 100 },
  congratsEmoji: { fontSize: 60, marginBottom: 10 },
  congratsTitle: { color: '#fff', fontSize: 28, fontWeight: '900', textAlign: 'center' },
  congratsSub: { color: '#000', fontWeight: 'bold', marginTop: 10 },
  title: { fontSize: 44, color: '#fff', fontWeight: '900', textAlign: 'center', marginBottom: 30 },
  list: { maxHeight: 320, marginBottom: 20 },
  btnLvl: { padding: 18, backgroundColor: 'rgba(255,255,255,0.04)', marginBottom: 8, borderRadius: 12, flexDirection: 'row', justifyContent: 'space-between' },
  btnActive: { borderColor: '#4ecca3', borderWidth: 1 },
  btnLvlText: { color: '#fff', fontWeight: 'bold' },
  btnStatus: { color: '#4ecca3', fontSize: 10, fontWeight: 'bold' },
  btnMain: { backgroundColor: '#4ecca3', padding: 20, borderRadius: 16, alignItems: 'center' },
  btnMainText: { fontWeight: '900', color: '#05050a', fontSize: 16 },
  btnSec: { marginTop: 15, padding: 15, alignItems: 'center' },
  btnSecText: { color: '#fff', opacity: 0.5 },
  scoreText: { color: '#4ecca3', fontSize: 72, fontWeight: '900', textAlign: 'center' },
  globalText: { color: 'rgba(255,255,255,0.4)', textAlign: 'center', marginBottom: 30, fontSize: 12 },
});

export default HomeScreen;