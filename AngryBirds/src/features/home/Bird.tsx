import Matter from 'matter-js';
import React from 'react';
import { View } from 'react-native';

type BirdProps = {
  body: Matter.Body;
  size: [number, number];
  color?: string;
};

const Bird: React.FC<BirdProps> = ({ body, size }) => {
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
        borderRadius: 12, // Slightly squared-circle for a modern mascot feel
        backgroundColor: '#f1c40f',
        // Layered shadows for depth
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
        transform: [{ rotate: `${angle}rad` }],
        justifyContent: 'center',
        alignItems: 'center'
      }}
    >
      {/* Visual "Eye" to show direction */}
      <View style={{
        width: 8, 
        height: 8, 
        backgroundColor: '#000', 
        borderRadius: 4, 
        position: 'absolute', 
        right: 8, 
        top: 10 
      }} />
    </View>
  );
};

export default Bird;