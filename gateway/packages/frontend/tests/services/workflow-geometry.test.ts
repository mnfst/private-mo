import { describe, it, expect } from 'vitest';
import { connectorPath, pointOnConnector } from '../../src/services/workflow-geometry';

describe('connectorPath', () => {
  it('draws an S-curve that leaves and arrives horizontally', () => {
    expect(connectorPath(0, 10, 100, 60)).toBe('M 0 10 C 50 10, 50 60, 100 60');
  });

  it('keeps the bend between 36 and 120 whatever the distance', () => {
    expect(connectorPath(0, 0, 20, 0)).toBe('M 0 0 C 36 0, -16 0, 20 0');
    expect(connectorPath(0, 0, 600, 0)).toBe('M 0 0 C 120 0, 480 0, 600 0');
  });
});

describe('pointOnConnector', () => {
  it('starts on the source and ends on the target', () => {
    expect(pointOnConnector(0, 10, 100, 60, 0)).toEqual({ x: 0, y: 10 });
    expect(pointOnConnector(0, 10, 100, 60, 1)).toEqual({ x: 100, y: 60 });
  });

  it('passes through the middle of the connector half-way', () => {
    expect(pointOnConnector(0, 10, 100, 60, 0.5)).toEqual({ x: 50, y: 35 });
  });
});
