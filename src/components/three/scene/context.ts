'use client';

import { createContext, useContext } from 'react';
import { DEFAULT_MARKERS, type Markers } from './markers';

export const MarkersContext = createContext<Markers>(DEFAULT_MARKERS);
export const useMarkers = () => useContext(MarkersContext);
