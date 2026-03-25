import Matter from 'matter-js';
import React from 'react';
import { View } from 'react-native';

type BirdProps = {
  body: Matter.Body;
  size: [number, number];
  color?: string;
};

const Bird: React.FC<BirdProps> = ({ body, size, color }) => {
  const x = body.position.x - size[0] / 2;
  const y = body.position.y - size[1] / 2;

  const angle = Math.min(Math.max(body.velocity.y * 0.05, -0.6), 1.0);

  return (
    <View
      style={{
        position: 'absolute',
        left: x,
        top: y,
        width: size[0],
        height: size[1],
        borderRadius: size[0] / 2,
        backgroundColor: color ?? '#f1c40f',
        borderWidth: 2,
        borderColor: '#e67e22',
        transform: [{ rotate: `${angle}rad` }],
      }}
    />
  );
};

export default Bird;