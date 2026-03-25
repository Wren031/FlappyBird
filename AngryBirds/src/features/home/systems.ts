import Matter from 'matter-js';
import { Dimensions } from 'react-native';
import { GameEntities } from '../types/types';


const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

type TouchType = {
  type: string;
};

type PhysicsArgs = {
  touches: TouchType[];
  time: { delta: number };
  dispatch: (event: { type: 'score' | 'game_over' | 'jump' }) => void;
};

type BodyWithFlags = Matter.Body & {
  passed?: boolean;
  gameOver?: boolean;
};

export const Physics = (entities: GameEntities, { touches, time, dispatch }: PhysicsArgs) => {
  const engine = entities.physics.engine;
  const settings = entities.physics.settings;

  touches
    .filter((t) => t.type === 'press')
    .forEach(() => {
      const bird = entities.Bird.body;
      if (!bird) return;

      Matter.Body.setVelocity(bird, {
        x: 0,
        y: settings.jumpForce,
      });

      dispatch({ type: 'jump' });
    });

  Matter.Engine.update(engine, Math.min(time.delta, 16.667));

  const bird = entities.Bird.body as BodyWithFlags | undefined;
  if (!bird) return entities;

  if (!bird.gameOver && (bird.position.y > SCREEN_HEIGHT || bird.position.y < 0)) {
    bird.gameOver = true;
    dispatch({ type: 'game_over' });
  }

  const birdX = bird.position.x;

  const topPipe = entities.PipeTop.body as BodyWithFlags | undefined;
  const bottomPipe = entities.PipeBottom.body as BodyWithFlags | undefined;

  [topPipe, bottomPipe].forEach((pipe) => {
    if (!pipe) return;
    Matter.Body.translate(pipe, { x: -settings.pipeSpeed, y: 0 });
  });

  if (bottomPipe && !bottomPipe.passed && birdX > bottomPipe.position.x) {
    bottomPipe.passed = true;
    dispatch({ type: 'score' });
  }

  if (topPipe && bottomPipe && topPipe.position.x < -100) {
    topPipe.passed = false;
    bottomPipe.passed = false;

    const gapCenterY =
      Math.random() * (SCREEN_HEIGHT - settings.gapSize - 240) + 120;

    const pipeHeight = 300;

    Matter.Body.setPosition(topPipe, {
      x: SCREEN_WIDTH + 100,
      y: gapCenterY - settings.gapSize / 2 - pipeHeight / 2,
    });

    Matter.Body.setPosition(bottomPipe, {
      x: SCREEN_WIDTH + 100,
      y: gapCenterY + settings.gapSize / 2 + pipeHeight / 2,
    });
  }

  return entities;
};

export const BackgroundSystem = (entities: GameEntities) => {
  ['BackLayer', 'MidLayer'].forEach((key) => {
    const layer = entities[key];
    if (!layer) return;

    layer.column1 -= layer.speed;
    layer.column2 -= layer.speed;

    if (layer.column1 <= -SCREEN_WIDTH) layer.column1 = SCREEN_WIDTH;
    if (layer.column2 <= -SCREEN_WIDTH) layer.column2 = SCREEN_WIDTH;
  });

  return entities;
};