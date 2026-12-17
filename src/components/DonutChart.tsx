import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatAmount, getGroupCssVar } from '../lib/format';
import type { GroupColorCode } from '../lib/types';
import { Icon } from './Icon';

export interface CategorySlice {
  id: string;
  name: string;
  amount: number;
  txCount: number;
}

export interface GroupBreakdown {
  id: string;
  name: string;
  color: GroupColorCode;
  amount: number;
  categories: CategorySlice[];
}

interface DonutChartProps {
  groups: GroupBreakdown[];
  total: number;
}

const SIZE = 196;
const CX = SIZE / 2;
const CY = SIZE / 2;
const R = 74;
const STROKE = 22;
const CIRCUMFERENCE = 2 * Math.PI * R;

export const DonutChart: React.FC<DonutChartProps> = ({ groups, total }) => {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const activeGroup = useMemo(
    () => groups.find((g) => g.id === selectedId) ?? null,
    [groups, selectedId],
  );

  const segments = useMemo(() => {
    if (total <= 0) return [];
    const gap = groups.length > 1 ? 3 : 0;
    let offset = 0;
    return groups.map((g) => {
      const ratio = g.amount / total;
      const rawLen = ratio * CIRCUMFERENCE;
      const len = Math.max(2, rawLen - gap);
      const seg = {
        group: g,
        pct: ratio * 100,
        dashArray: `${len} ${CIRCUMFERENCE - len}`,
        dashOffset: -offset,
      };
      offset += rawLen;
      return seg;
    });
  }, [groups, total]);

  const toggleGroup = (id: string) => {
    setSelectedId((prev) => (prev === id ? null : id));
  };

  return (
    <div className="donut-wrap">
      <div className="donut-visual">
        <svg
          className="donut-svg"
          viewBox={`0 0 ${SIZE} ${SIZE}`}
          role="img"
          aria-label="各群組支出比例"
        >
          <circle
            className="donut-track"
            cx={CX}
            cy={CY}
            r={R}
            fill="none"
            strokeWidth={STROKE}
          />
          <g transform={`rotate(-90 ${CX} ${CY})`}>
            {segments.map(({ group, dashArray, dashOffset }) => {
              const isSelected = activeGroup?.id === group.id;
              const isDimmed = activeGroup !== null && !isSelected;
              return (
                <circle
                  key={group.id}
                  className={`donut-seg${isSelected ? ' is-selected' : ''}${isDimmed ? ' is-dim' : ''}`}
                  cx={CX}
                  cy={CY}
                  r={R}
                  fill="none"
                  stroke={getGroupCssVar(group.color)}
                  strokeWidth={isSelected ? STROKE + 3 : STROKE}
                  strokeDasharray={dashArray}
                  strokeDashoffset={dashOffset}
                  onClick={() => toggleGroup(group.id)}
                />
              );
            })}
          </g>
        </svg>

        <div className="donut-center" aria-live="polite">
          {activeGroup ? (
            <>
              <span className="donut-center-label">{activeGroup.name}</span>
              <b className="donut-center-val num">{formatAmount(activeGroup.amount)}</b>
              <span className="donut-center-sub num">
                {((activeGroup.amount / total) * 100).toFixed(1)}%
              </span>
            </>
          ) : (
            <>
              <span className="donut-center-label">總支出</span>
              <b className="donut-center-val num">{formatAmount(total)}</b>
              <span className="donut-center-sub">點擊群組展開分類</span>
            </>
          )}
        </div>
      </div>

      <div className="legend">
        {groups.map((g) => {
          const isOpen = activeGroup?.id === g.id;
          const pct = ((g.amount / total) * 100).toFixed(1);
          const colorVar = getGroupCssVar(g.color);
          return (
            <div key={g.id} className={`legend-group${isOpen ? ' is-open' : ''}`}>
              <button
                type="button"
                className="legend-row"
                data-testid="legend-row"
                aria-expanded={isOpen}
                onClick={() => toggleGroup(g.id)}
              >
                <span className="chip" style={{ background: colorVar }} aria-hidden="true" />
                <span className="legend-name">{g.name}</span>
                <span className="pct num">{pct}%</span>
                <b className="num">{formatAmount(g.amount)}</b>
              </button>

              {isOpen && (
                <div className="drill-box">
                  <div className="drill-list">
                    {g.categories.map((cat) => {
                      const catPct = g.amount > 0 ? (cat.amount / g.amount) * 100 : 0;
                      return (
                        <div key={cat.id} className="drill-row">
                          <div className="drill-row-top">
                            <span className="drill-cat-name">
                              {cat.name}
                              {cat.txCount > 0 && <small className="num"> · {cat.txCount} 筆</small>}
                            </span>
                            <b className="num">{formatAmount(cat.amount)}</b>
                          </div>
                          <div className="drill-track">
                            <div
                              className="drill-fill"
                              style={{ width: `${Math.max(2, catPct)}%`, background: colorVar }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="drill-foot">
                    <Link to={`/transactions?group=${encodeURIComponent(g.id)}`} className="drill-link">
                      <span>查看「{g.name}」明細</span>
                      <Icon name="right" size={14} />
                    </Link>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
