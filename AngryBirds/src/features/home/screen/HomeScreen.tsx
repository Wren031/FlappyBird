import AsyncStorage from '@react-native-async-storage/async-storage';
import { Audio } from 'expo-av';
import Matter from 'matter-js';
import React, { useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  LogBox,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { GameEngine } from 'react-native-game-engine';

import { Difficulty, GameEntities, GameEvent, GameStatus, PhysicsSettings } from '../../types/types';
import Background from '../Background';
import Bird from '../Bird';
import Pipe from '../Pipe';
import { BackgroundSystem, Physics } from '../systems';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

LogBox.ignoreLogs([
  'pointerEvents is deprecated',
  '[expo-av]: Expo AV has been deprecated',
]);

type Particle = {
  id: number;
  x: number;
  y: number;
  size: number;
  color: string;
};

const HomeScreen: React.FC = () => {
  const [running, setRunning] = useState(false);
  const [gameStatus, setGameStatus] = useState<GameStatus>('menu');
  const [score, setScore] = useState(0);
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [history, setHistory] = useState({
    easy: 0,
    medium: 0,
    hard: 0,
  });
  const [particles, setParticles] = useState<Particle[]>([]);
  const [soundsLoaded, setSoundsLoaded] = useState(false);

  const gameEngineRef = useRef<any>(null);
  const wingSound = useRef<Audio.Sound | null>(null);
  const hitSound = useRef<Audio.Sound | null>(null);
  const particleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const loadSounds = async () => {
      try {
        const wing = new Audio.Sound();
        const hit = new Audio.Sound();

        await wing.loadAsync(require('../../../../assets/sounds/audio_wing.wav'));
        await hit.loadAsync(require('../../../../assets/sounds/audio_hit.wav'));

        wingSound.current = wing;
        hitSound.current = hit;
        setSoundsLoaded(true);
      } catch (error) {
        console.log('Sound load failed:', error);
      }
    };

    loadSounds();

    return () => {
      wingSound.current?.unloadAsync();
      hitSound.current?.unloadAsync();
      if (particleTimerRef.current) clearTimeout(particleTimerRef.current);
    };
  }, []);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      const easy = await AsyncStorage.getItem('@highscore_easy');
      const medium = await AsyncStorage.getItem('@highscore_medium');
      const hard = await AsyncStorage.getItem('@highscore_hard');

      setHistory({
        easy: easy ? parseInt(easy, 10) : 0,
        medium: medium ? parseInt(medium, 10) : 0,
        hard: hard ? parseInt(hard, 10) : 0,
      });
    } catch (error) {
      console.log('History load failed:', error);
    }
  };

  const getSettings = (): PhysicsSettings => {
    switch (difficulty) {
      case 'easy':
        return { pipeSpeed: 2.5, jumpForce: -9, gapSize: 210 };
      case 'medium':
        return { pipeSpeed: 3.5, jumpForce: -10, gapSize: 185 };
      case 'hard':
        return { pipeSpeed: 4.8, jumpForce: -11, gapSize: 155 };
      default:
        return { pipeSpeed: 3.5, jumpForce: -10, gapSize: 185 };
    }
  };

  const createParticles = () => {
    const newParticles: Particle[] = Array.from({ length: 18 }).map((_, index) => ({
      id: index + Date.now(),
      x: SCREEN_WIDTH / 4 + (Math.random() * 80 - 40),
      y: SCREEN_HEIGHT / 2 + (Math.random() * 80 - 40),
      size: Math.random() * 8 + 4,
      color: ['#f1c40f', '#e67e22', '#ffffff', '#ff7675'][index % 4],
    }));

    setParticles(newParticles);

    if (particleTimerRef.current) clearTimeout(particleTimerRef.current);
    particleTimerRef.current = setTimeout(() => {
      setParticles([]);
    }, 700);
  };

  const getMedal = () => {
    if (score >= 20) return '🥇 GOLD';
    if (score >= 10) return '🥈 SILVER';
    if (score >= 5) return '🥉 BRONZE';
    return '🙂 KEEP TRYING';
  };

  const setupWorld = (): GameEntities => {
    const engine = Matter.Engine.create({ enableSleeping: false });
    const world = engine.world;
    world.gravity.y = 1.2;

    const settings = getSettings();
    const pipeHeight = 300;
    const initialGapCenter = SCREEN_HEIGHT / 2;

    const birdBody = Matter.Bodies.rectangle(
      SCREEN_WIDTH / 4,
      SCREEN_HEIGHT / 2,
      40,
      40,
      { label: 'Bird' }
    );

    const pipeTop = Matter.Bodies.rectangle(
      SCREEN_WIDTH + 100,
      initialGapCenter - settings.gapSize / 2 - pipeHeight / 2,
      60,
      pipeHeight,
      { isStatic: true, label: 'PipeTop' }
    );

    const pipeBottom = Matter.Bodies.rectangle(
      SCREEN_WIDTH + 100,
      initialGapCenter + settings.gapSize / 2 + pipeHeight / 2,
      60,
      pipeHeight,
      { isStatic: true, label: 'PipeBottom' }
    ) as Matter.Body & { passed?: boolean };

    Matter.World.add(world, [birdBody, pipeTop, pipeBottom]);

    Matter.Events.on(engine, 'collisionStart', (event) => {
      event.pairs.forEach((pair) => {
        if (pair.bodyA.label === 'Bird' || pair.bodyB.label === 'Bird') {
          gameEngineRef.current?.dispatch?.({ type: 'game_over' });
        }
      });
    });

    return {
      physics: {
        engine,
        world,
        settings,
      },

      Bird: {
        body: birdBody,
        size: [40, 40],
        color: '#f1c40f',
        renderer: Bird,
      },

      PipeTop: {
        body: pipeTop,
        size: [60, pipeHeight],
        color: '#2ecc71',
        renderer: Pipe,
      },

      PipeBottom: {
        body: pipeBottom,
        size: [60, pipeHeight],
        color: '#2ecc71',
        renderer: Pipe,
      },

      BackLayer: {
        column1: 0,
        column2: SCREEN_WIDTH,
        speed: 0.5,
        zIndex: -2,
        source: {
          uri: 'https://raw.githubusercontent.com/fethica/Flappy-Bird-Assets/master/sprites/background-day.png',
        },
        layout: { top: 0, height: SCREEN_HEIGHT },
        renderer: Background,
      },

      MidLayer: {
        column1: 0,
        column2: SCREEN_WIDTH,
        speed: 1.5,
        zIndex: -1,
        source: {
          uri: 'https://raw.githubusercontent.com/fethica/Flappy-Bird-Assets/master/sprites/base.png',
        },
        layout: { top: SCREEN_HEIGHT - 100, height: 100 },
        renderer: Background,
      },
    };
  };

  const playWing = async () => {
    try {
      if (!soundsLoaded || !wingSound.current) return;
      await wingSound.current.replayAsync();
    } catch {}
  };

  const playHit = async () => {
    try {
      if (!soundsLoaded || !hitSound.current) return;
      await hitSound.current.replayAsync();
    } catch {}
  };

  const saveHighScore = async () => {
    try {
      const key = `@highscore_${difficulty}`;
      const saved = await AsyncStorage.getItem(key);
      const currentHigh = saved ? parseInt(saved, 10) : 0;

      if (score > currentHigh) {
        await AsyncStorage.setItem(key, score.toString());
      }

      await loadHistory();
    } catch (error) {
      console.log('Save high score failed:', error);
    }
  };

  const onGameOver = async () => {
    if (gameStatus === 'gameover') return;

    setRunning(false);
    setGameStatus('gameover');
    createParticles();
    await playHit();
    await saveHighScore();
  };

  const handleEvent = (e: GameEvent) => {
    if (e.type === 'jump') {
      playWing();
      return;
    }

    if (e.type === 'score') {
      setScore((prev) => prev + 1);
      return;
    }

    if (e.type === 'game_over') {
      onGameOver();
    }
  };

  const startGame = () => {
    setScore(0);
    setParticles([]);
    setGameStatus('playing');
    setRunning(true);
    gameEngineRef.current?.swap(setupWorld());
  };

  return (
    <View style={styles.container}>
      <GameEngine
        ref={(ref) => {
          gameEngineRef.current = ref;
        }}
        systems={[Physics, BackgroundSystem]}
        entities={setupWorld()}
        running={running}
        onEvent={handleEvent}
        style={styles.gameContainer}
      />

      {gameStatus === 'playing' && (
        <>
          <Text style={styles.scoreText}>{score}</Text>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{difficulty.toUpperCase()}</Text>
          </View>
        </>
      )}

      {particles.map((p) => (
        <View
          key={p.id}
          style={[
            styles.particle,
            {
              left: p.x,
              top: p.y,
              width: p.size,
              height: p.size,
              backgroundColor: p.color,
            },
          ]}
        />
      ))}

      {gameStatus === 'menu' && (
        <View style={styles.overlay}>
          <Text style={styles.titleText}>FLAPPY</Text>
          <Text style={styles.subtitleText}>Choose difficulty</Text>

          <TouchableOpacity
            style={[styles.button, difficulty === 'easy' && styles.difficultySelected]}
            onPress={() => setDifficulty('easy')}
          >
            <Text style={styles.buttonText}>EASY</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, difficulty === 'medium' && styles.difficultySelected]}
            onPress={() => setDifficulty('medium')}
          >
            <Text style={styles.buttonText}>MEDIUM</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.button, difficulty === 'hard' && styles.difficultySelected]}
            onPress={() => setDifficulty('hard')}
          >
            <Text style={styles.buttonText}>HARD</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.mainButton} onPress={startGame}>
            <Text style={styles.mainButtonText}>PLAY</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryButton} onPress={() => setGameStatus('history')}>
            <Text style={styles.secondaryButtonText}>HISTORY</Text>
          </TouchableOpacity>
        </View>
      )}

      {gameStatus === 'history' && (
        <View style={styles.overlay}>
          <Text style={styles.titleText}>HISTORY</Text>

          <View style={styles.historyCard}>
            <Text style={styles.historyText}>Easy: {history.easy}</Text>
            <Text style={styles.historyText}>Medium: {history.medium}</Text>
            <Text style={styles.historyText}>Hard: {history.hard}</Text>
          </View>

          <TouchableOpacity style={styles.mainButton} onPress={() => setGameStatus('menu')}>
            <Text style={styles.mainButtonText}>BACK</Text>
          </TouchableOpacity>
        </View>
      )}

      {gameStatus === 'gameover' && (
        <View style={styles.overlay}>
          <Text style={styles.titleText}>GAME OVER</Text>
          <Text style={styles.medalText}>{getMedal()}</Text>
          <Text style={styles.gameOverInfo}>Score: {score}</Text>
          <Text style={styles.gameOverInfo}>Mode: {difficulty.toUpperCase()}</Text>

          <TouchableOpacity style={styles.mainButton} onPress={startGame}>
            <Text style={styles.mainButtonText}>RETRY</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.secondaryButton} onPress={() => setGameStatus('menu')}>
            <Text style={styles.secondaryButtonText}>MENU</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

export default HomeScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#70c5ce',
  },
  gameContainer: {
    flex: 1,
  },
  scoreText: {
    position: 'absolute',
    top: 60,
    alignSelf: 'center',
    fontSize: 68,
    color: '#fff',
    zIndex: 20,
    fontWeight: '900',
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  badge: {
    position: 'absolute',
    top: 24,
    right: 20,
    backgroundColor: 'rgba(0,0,0,0.25)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    zIndex: 20,
  },
  badgeText: {
    color: '#fff',
    fontWeight: '800',
    fontSize: 12,
  },
  overlay: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.28)',
    zIndex: 30,
    paddingHorizontal: 24,
  },
  titleText: {
    fontSize: 42,
    color: '#fff',
    fontWeight: '900',
    marginBottom: 12,
    textShadowColor: 'rgba(0,0,0,0.35)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 6,
  },
  subtitleText: {
    fontSize: 18,
    color: '#fff',
    marginBottom: 18,
    fontWeight: '600',
  },
  button: {
    width: 220,
    backgroundColor: '#f39c12',
    paddingVertical: 15,
    paddingHorizontal: 30,
    borderRadius: 14,
    marginVertical: 7,
    borderBottomWidth: 5,
    borderBottomColor: '#d35400',
  },
  difficultySelected: {
    backgroundColor: '#2ecc71',
    borderBottomColor: '#1e8449',
  },
  buttonText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: '900',
    textAlign: 'center',
  },
  mainButton: {
    width: 220,
    backgroundColor: '#e67e22',
    paddingVertical: 16,
    paddingHorizontal: 30,
    borderRadius: 14,
    marginTop: 18,
    borderBottomWidth: 5,
    borderBottomColor: '#ca6f1e',
  },
  mainButtonText: {
    color: '#fff',
    fontSize: 22,
    fontWeight: '900',
    textAlign: 'center',
  },
  secondaryButton: {
    width: 220,
    backgroundColor: '#3498db',
    paddingVertical: 14,
    paddingHorizontal: 30,
    borderRadius: 14,
    marginTop: 12,
    borderBottomWidth: 5,
    borderBottomColor: '#21618c',
  },
  secondaryButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: '800',
    textAlign: 'center',
  },
  medalText: {
    fontSize: 30,
    color: '#fff',
    fontWeight: '900',
    marginVertical: 10,
  },
  gameOverInfo: {
    fontSize: 20,
    color: '#fff',
    fontWeight: '700',
    marginBottom: 6,
  },
  historyCard: {
    width: 240,
    backgroundColor: 'rgba(255,255,255,0.18)',
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 20,
    marginVertical: 14,
  },
  historyText: {
    fontSize: 22,
    color: '#fff',
    fontWeight: '800',
    marginVertical: 6,
    textAlign: 'center',
  },
  particle: {
    position: 'absolute',
    borderRadius: 999,
    opacity: 0.9,
    zIndex: 50,
  },
});