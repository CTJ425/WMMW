import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { RouteList } from './RouteList';
import { makeTx } from '../test/fixtures';

const today = '2026-11-28';

const txs = [
  makeTx({ id: 't-lunch', occurred_on: '2026-11-28', category_name: '午餐', amount: 120, note: '便當' }),
  makeTx({ id: 't-mrt', occurred_on: '2026-11-28', category_name: '捷運', amount: 105 }),
  makeTx({ id: 't-salary', occurred_on: '2026-11-27', category_name: '薪資', amount: 52000, kind: 'income' }),
  makeTx({ id: 't-dinner', occurred_on: '2026-11-27', category_name: '晚餐', amount: 570 }),
];

function renderList(onSelect = vi.fn()) {
  render(<RouteList transactions={txs} today={today} onSelect={onSelect} emptyText="沒有交易" />);
  return onSelect;
}

describe('RouteList', () => {
  it('groups transactions into one stop per day, newest first (C1)', () => {
    renderList();
    const stops = screen.getAllByRole('heading', { level: 3 });
    expect(stops.map((s) => s.textContent)).toEqual(['11/28今天 · 週六', '11/27週五']);
  });

  it('sums each day as spending or as a positive balance (C2)', () => {
    renderList();
    expect(screen.getByText('支出 225')).toBeInTheDocument();
    expect(screen.getByText('結餘 +51,430')).toBeInTheDocument();
  });

  it('marks income amounts with a plus sign and shows notes (C3)', () => {
    renderList();
    expect(screen.getByRole('button', { name: /薪資/ })).toHaveTextContent('+52,000');
    expect(screen.getByRole('button', { name: /午餐/ })).toHaveTextContent('便當');
  });

  it('reports the chosen transaction (C4)', async () => {
    const onSelect = renderList();
    await userEvent.setup().click(screen.getByRole('button', { name: /捷運/ }));
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 't-mrt' }));
  });

  it('shows the empty text when there is nothing to list (C5)', () => {
    render(<RouteList transactions={[]} today={today} onSelect={vi.fn()} emptyText="沒有交易" />);
    expect(screen.getByText('沒有交易')).toBeInTheDocument();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('lists each day in its own group (C6)', () => {
    renderList();
    const day = screen.getByRole('heading', { name: /11\/27/ }).closest('section')!;
    expect(within(day).getAllByRole('button')).toHaveLength(2);
  });

  it('adds the recorder and a recurring mark to the second line when asked (D1)', () => {
    const shared = [
      makeTx({ id: 't-a', note: '早餐店', creator_name: '小明' }),
      makeTx({ id: 't-b', category_name: '房租', note: null, creator_name: '小華', recurring_rule_id: 'r-1' }),
    ];
    const { rerender } = render(
      <RouteList transactions={shared} today={today} onSelect={vi.fn()} emptyText="" showCreator />,
    );
    expect(screen.getByRole('button', { name: /午餐/ })).toHaveTextContent('早餐店 · 小明');
    expect(screen.getByRole('button', { name: /房租/ })).toHaveTextContent('小華 · 週期');

    rerender(<RouteList transactions={shared} today={today} onSelect={vi.fn()} emptyText="" />);
    expect(screen.getByRole('button', { name: /午餐/ })).not.toHaveTextContent('小明');
    expect(screen.getByRole('button', { name: /房租/ })).toHaveTextContent('週期');
  });
});
