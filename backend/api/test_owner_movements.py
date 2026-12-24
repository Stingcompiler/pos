"""سحوبات المالك وإيداعاته: تغيّر الصندوق ولا تمس الربح."""

from datetime import timedelta
from decimal import Decimal

from api import services
from api.models import DailyClose, OwnerMovement

from .test_critical_fixes import CriticalFixTestCase

D = Decimal
URL = '/api/owner-movements/'


class OwnerMovementTests(CriticalFixTestCase):

    def setUp(self):
        super().setUp()
        self.boss = self.client_for(self.manager)

    def move(self, amount, kind='withdrawal', client=None, day=None, **extra):
        return (client or self.boss).post(URL, {
            'date': str(day or self.today), 'kind': kind, 'method': 'cash', 'amount': str(amount), **extra,
        }, format='json')

    def test_cash_moves_the_drawer_but_not_expenses_or_profit(self):
        before = self.boss.get('/api/reports/sales/', {'period': 'daily'}).data['overall']
        self.assertEqual(self.move(120).status_code, 201)
        self.assertEqual(self.move(50, 'deposit').status_code, 201)
        summary = services.daily_summary(self.today, opening_cash=500)
        self.assertEqual(summary['cash_owner_out'], D('120'))
        self.assertEqual(summary['cash_owner_in'], D('50'))
        self.assertEqual(summary['expected_cash'], D('430'))
        self.assertEqual(summary['expenses_total'], D('0'))
        self.assertEqual(summary['cash_in'], D('0'))
        after = self.boss.get('/api/reports/sales/', {'period': 'daily'}).data['overall']
        self.assertEqual(after['net_profit'], before['net_profit'])
        self.assertEqual((after['owner_withdrawals'], after['owner_deposits']), (120.0, 50.0))

    def test_bank_moves_the_account_not_the_drawer(self):
        bank = {'method': 'bank', 'bank_account': self.bank.pk}
        self.assertEqual(self.move(70, **bank).status_code, 201)
        self.assertEqual(self.move(30, 'deposit', **bank).status_code, 201)
        summary = services.daily_summary(self.today, opening_cash=500)
        self.assertEqual(summary['expected_cash'], D('500'))
        row, = summary['banks']
        self.assertEqual((row['in'], row['out'], row['count'], row['unverified']), (D('30'), D('70'), 0, 0))
        self.assertEqual(self.move(70, method='bank').status_code, 400)
        self.assertEqual(self.boss.delete(f'/api/bank-accounts/{self.bank.pk}/').status_code, 400)

    def test_cash_movement_drops_a_stray_bank_account(self):
        self.assertIsNone(self.move(10, bank_account=self.bank.pk).data['bank_account'])

    def test_unclosed_day_carries_into_the_next_opening(self):
        services.close_day(day=self.today - timedelta(days=2), counted_cash=1000, user=self.manager)
        yesterday = self.today - timedelta(days=1)
        self.move(300, day=yesterday)
        self.move(100, 'deposit', day=yesterday)
        self.assertEqual(services.unclosed_cash_days(self.today), {yesterday: D('-200')})
        self.assertEqual(services.default_opening_cash(self.today), D('800'))

    def test_closed_or_future_day_and_bad_input_are_refused(self):
        movement = self.move(10).data
        services.close_day(day=self.today, counted_cash=0, user=self.manager)
        self.assertEqual(self.move(10).status_code, 400)
        self.assertEqual(self.boss.delete(f"{URL}{movement['id']}/").status_code, 400)
        DailyClose.objects.all().delete()
        self.assertEqual(self.move(10, day=self.today + timedelta(days=1)).status_code, 400)
        for amount in ('0', '-5', 'NaN'):
            self.assertEqual(self.move(amount).status_code, 400, amount)
        self.assertEqual(self.move(10, 'gift').status_code, 400)
        self.assertEqual(OwnerMovement.objects.count(), 1)

    def test_roles_and_no_editing(self):
        supervisor, employee = self.client_for(self.supervisor), self.client_for(self.employee)
        self.assertEqual(self.move(10, client=employee).status_code, 403)
        self.assertEqual(employee.get(URL).status_code, 403)
        response = self.move(10, client=supervisor)
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.data['created_by_name'], self.supervisor.username)
        url = f"{URL}{response.data['id']}/"
        self.assertEqual(supervisor.delete(url).status_code, 403)
        self.assertEqual(self.boss.patch(url, {'amount': '1'}, format='json').status_code, 405)
        self.assertEqual(self.boss.delete(url).status_code, 204)

    def test_list_filters_by_day(self):
        self.move(10)
        self.move(20, day=self.today - timedelta(days=1))
        rows = self.boss.get(URL, {'date': str(self.today)}).data['results']
        self.assertEqual([row['amount'] for row in rows], ['10.00'])
