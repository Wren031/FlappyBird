import Matter from 'matter-js';
import React from 'react';

export type Difficulty = 'easy' | 'medium' | 'hard';
export type GameStatus = 'menu' | 'playing' | 'gameover' | 'history';

export type GameEvent = {
  type: 'score' | 'game_over' | 'jump';
};

export interface PhysicsSettings {
  pipeSpeed: number;
  jumpForce: number;
  gapSize: number;
}

export interface PhysicsEntity {
  engine: Matter.Engine;
  world: Matter.World;
  settings: PhysicsSettings;
}

export interface GameEntity {
  body?: Matter.Body;
  size?: [number, number];
  color?: string;
  renderer?: React.FC<any>;
  column1?: number;
  column2?: number;
  speed?: number;
  zIndex?: number;
  source?: { uri: string };
  layout?: { top: number; height: number };
}

export interface GameEntities {
  physics: PhysicsEntity;
  Bird: GameEntity;
  PipeTop: GameEntity;
  PipeBottom: GameEntity;
  BackLayer: GameEntity;
  MidLayer: GameEntity;
  [key: string]: any;
}