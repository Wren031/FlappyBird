import React from 'react';
import { Dimensions, Image, View } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

type BackgroundProps = {
  column1: number;
  column2: number;
  source: { uri: string };
  layout: { top: number; height: number };
  zIndex?: number;
};

const Background: React.FC<BackgroundProps> = ({
  column1,
  column2,
  source,
  layout,
  zIndex = 0,
}) => {
  return (
    <View
      style={{
        position: 'absolute',
        left: 0,
        top: 0,
        width: SCREEN_WIDTH,
        height: SCREEN_HEIGHT,
        zIndex,
      }}
    >
      <Image
        source={source}
        style={{
          position: 'absolute',
          left: column1,
          top: layout.top,
          width: SCREEN_WIDTH,
          height: layout.height,
        }}
        resizeMode="stretch"
      />
      <Image
        source={source}
        style={{
          position: 'absolute',
          left: column2,
          top: layout.top,
          width: SCREEN_WIDTH,
          height: layout.height,
        }}
        resizeMode="stretch"
      />
    </View>
  );
};

export default Background;