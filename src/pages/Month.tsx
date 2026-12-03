import React from 'react';
import { Budgets } from './Budgets';
import { Charts } from './Charts';

// Interim 本月 page for P1: the existing budget and chart pages, one after the other.
// P4 replaces this whole page (docs/UI-SPEC.md §7).
export const Month: React.FC = () => (
  <>
    <Budgets />
    <Charts />
  </>
);

export default Month;
