"""حسابات الموردين (المستحق والسداد)، ورفض التحويل المزيف."""

from datetime import timedelta
from decimal import Decimal

from api import services
from api.models import (
    BankAccount, Customer, DailyClose, Payment, Supplier, SupplierPayment,
)

from .test_critical_fixes import CriticalFixTestCase

D = Decimal


class SupplierAccountTests(CriticalFixTestCase):

    def setUp(self):
        super().setUp()
        self.supplier = Supplier.objects.create(company_name='النيل', phone_number='1')
        self.url = f'/api/suppliers/{self.supplier.pk}/'
        self.boss = self.client_for(self.manager)

    def buy(self, quantity=10, price='20', method='credit', **extra):
        return services.create_supply_deal(
            supplier=self.supplier, spare_part=self.part, quantity_added=quantity,
            purchase_price=D(price), payment_method=method, user=self.manager, **extra)

    def pay(self, amount, client=None, **extra):
        return (client or self.boss).post(
            f'{self.url}payments/', {'method': 'cash', 'amount': str(amount), **extra}, format='json')

    def balance(self):
        return services.supplier_balance(self.supplier)

    def test_only_credit_deals_and_opening_balance_are_owed(self):
        self.buy()
        self.buy(method='cash')
        self.buy(method='external')
        self.buy(method='')
        response = self.boss.patch(self.url, {'opening_balance': '50'}, format='json')
        self.assertEqual(response.data['balance'], '250.00')
        self.assertEqual(self.boss.get(self.url).data['balance'], '250.00')
        self.assertEqual(self.boss.get('/api/suppliers/debt/').data['total'], '250.00')

    def test_cash_payment_leaves_the_drawer_and_is_not_an_expense(self):
        self.buy()
        self.assertEqual(self.pay(120).status_code, 201)
        summary = services.daily_summary(self.today, opening_cash=500)
        self.assertEqual(summary['cash_supplier_payments'], D('120'))
        self.assertEqual(summary['expected_cash'], D('380'))
        self.assertEqual(summary['expenses_total'], D('0'))
        self.assertEqual(self.balance(), D('80'))

    def test_bank_payment_is_outgoing_and_reference_is_single_use(self):
        self.buy()
        bank = {'method': 'bank', 'bank_account': self.bank.pk, 'reference_id': 'AB-77'}
        self.assertEqual(self.pay(60, **bank).status_code, 201)
        self.assertEqual(self.pay(60, **{**bank, 'reference_id': 'ab 77'}).status_code, 400)
        self.assertEqual(self.pay(60, method='bank', reference_id='X1').status_code, 400)
        summary = services.daily_summary(self.today, opening_cash=0)
        self.assertEqual(summary['banks'][0]['out'], D('60'))
        self.assertEqual(summary['expected_cash'], D('0'))
        self.assertEqual(self.boss.delete(f'/api/bank-accounts/{self.bank.pk}/').status_code, 400)

    def test_bank_account_used_by_supply_deal_is_not_deleted(self):
        self.buy(method='bank', bank_account=self.bank)
        self.assertEqual(self.boss.delete(f'/api/bank-accounts/{self.bank.pk}/').status_code, 400)

    def test_payment_never_exceeds_what_is_owed(self):
        self.buy()
        self.assertEqual(self.pay('200.01').status_code, 400)
        self.assertEqual(self.pay(0).status_code, 400)
        self.assertEqual(self.pay(200).status_code, 201)
        self.assertEqual(self.pay(1).status_code, 400)

    def test_unclosed_day_carries_supplier_cash(self):
        services.close_day(day=self.today - timedelta(days=2), counted_cash=1000, user=self.manager)
        self.buy()
        self.pay(150)
        self.move_to(SupplierPayment.objects.get(), self.today - timedelta(days=1))
        self.assertEqual(services.default_opening_cash(self.today), D('850'))

    def test_closed_day_blocks_paying_and_cancelling(self):
        self.buy()
        self.pay(50)
        payment = SupplierPayment.objects.get()
        services.close_day(day=self.today, counted_cash=0, user=self.manager)
        self.assertEqual(self.pay(10).status_code, 400)
        self.assertEqual(self.boss.delete(f'{self.url}payments/{payment.pk}/').status_code, 400)
        DailyClose.objects.all().delete()
        self.assertEqual(self.boss.delete(f'{self.url}payments/{payment.pk}/').status_code, 204)
        self.assertEqual(self.balance(), D('200'))

    def test_paid_deal_cannot_be_cancelled(self):
        deal = self.buy()
        self.pay(50)
        self.assertEqual(self.boss.delete(f'/api/supply-deals/{deal.pk}/').status_code, 400)
        SupplierPayment.objects.all().delete()
        self.assertEqual(self.boss.delete(f'/api/supply-deals/{deal.pk}/').status_code, 204)

    def test_opening_balance_cannot_drop_below_what_was_paid(self):
        self.boss.patch(self.url, {'opening_balance': '100'}, format='json')
        self.pay(70)
        self.assertEqual(self.boss.patch(self.url, {'opening_balance': '60'}, format='json').status_code, 400)
        self.assertEqual(self.boss.patch(self.url, {'opening_balance': '-5'}, format='json').status_code, 400)
        response = self.boss.patch(self.url, {'opening_balance': '70'}, format='json')
        self.assertEqual(response.data['balance'], '0.00')

    def test_supplier_with_debt_is_not_deleted(self):
        self.boss.patch(self.url, {'opening_balance': '100'}, format='json')
        self.assertEqual(self.boss.delete(self.url).status_code, 400)
        self.boss.patch(self.url, {'opening_balance': '0'}, format='json')
        self.assertEqual(self.boss.delete(self.url).status_code, 204)

    def test_statement_running_balance(self):
        self.boss.patch(self.url, {'opening_balance': '100'}, format='json')
        self.buy()
        self.pay(70)
        data = self.boss.get(f'{self.url}statement/').data
        self.assertEqual([entry['type'] for entry in data['entries']], ['opening', 'deal', 'payment'])
        self.assertEqual([entry['balance'] for entry in data['entries']], ['100.00', '300.00', '230.00'])
        self.assertEqual(data['supplier']['balance'], '230.00')

    def test_roles(self):
        self.buy()
        self.pay(10)
        payment = SupplierPayment.objects.get()
        employee, supervisor = self.client_for(self.employee), self.client_for(self.supervisor)
        for path in ('statement/', '../debt/'):
            url = '/api/suppliers/debt/' if path.startswith('..') else self.url + path
            self.assertEqual(employee.get(url).status_code, 403)
            self.assertEqual(supervisor.get(url).status_code, 200)
        self.assertEqual(self.pay(10, employee).status_code, 403)
        self.assertNotIn('balance', employee.get(self.url).data)
        self.assertNotIn('opening_balance', employee.get('/api/suppliers/').data['results'][0])
        self.assertEqual(self.pay(10, supervisor).status_code, 201)
        self.assertEqual(supervisor.delete(f'{self.url}payments/{payment.pk}/').status_code, 403)

    def test_has_balance_filter(self):
        Supplier.objects.create(company_name='بلا دين', phone_number='2')
        self.buy()
        rows = self.boss.get('/api/suppliers/?has_balance=1').data['results']
        self.assertEqual([row['id'] for row in rows], [self.supplier.pk])


class RejectTransferTests(CriticalFixTestCase):

    def setUp(self):
        super().setUp()
        self.boss = self.client_for(self.manager)

    def act(self, payment, action, data=None, client=None):
        return (client or self.boss).post(f'/api/payments/{payment.pk}/{action}/', data or {}, format='json')

    def balance(self):
        return services.customer_balance(self.customer)

    def test_rejected_sale_becomes_customer_debt_beyond_limit(self):
        invoice = self.sell(4, [self.transfer(60), {'method': 'cash', 'amount': '40'}], self.customer)
        payment = invoice.payments.get(method='bank')
        response = self.act(payment, 'reject', {'reason': 'لم يصل'})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data['rejected_by_name'], self.manager.username)
        invoice.refresh_from_db()
        self.assertEqual((invoice.paid_amount, invoice.credit_amount), (D('40'), D('60')))
        self.assertEqual(invoice.payment_method, 'credit')
        self.assertEqual(self.balance(), D('60'))
        self.assertEqual(services.total_outstanding_credit(), D('60'))
        statement = services.customer_statement(self.customer)
        self.assertEqual([row['type'] for row in statement], ['rejected'])
        self.assertEqual(statement[-1]['balance'], D('60'))
        # الدين يُحصَّل كأي دين.
        services.record_collection(customer=self.customer, method='cash', amount=60, user=self.employee)
        self.assertEqual(self.balance(), D('0'))

    def test_statement_keeps_original_credit_separate(self):
        self.customer.credit_limit = D('100')
        self.customer.save()
        invoice = self.sell(4, [self.transfer(60)], self.customer)
        self.act(invoice.payments.get(), 'reject')
        rows = services.customer_statement(self.customer)
        self.assertEqual([(row['type'], row['debit']) for row in rows],
                         [('invoice', D('40')), ('rejected', D('60'))])
        self.assertEqual(rows[-1]['balance'], self.balance())

    def test_rejected_collection_restores_debt(self):
        self.customer.credit_limit = D('100')
        self.customer.save()
        self.sell(4, [], self.customer)
        payment = services.record_collection(customer=self.customer, user=self.manager, **self.transfer(100))
        self.assertEqual(self.balance(), D('0'))
        self.act(payment, 'reject')
        self.assertEqual(self.balance(), D('100'))
        annotated = services.annotate_customer_balances(Customer.objects.all()).get(pk=self.customer.pk)
        self.assertEqual(annotated.annotated_balance, D('100'))
        self.assertEqual(services.customer_statement(self.customer)[-1]['balance'], D('100'))
        self.assertEqual(services.daily_summary(self.today)['collections'], D('0'))

    def test_rejected_transfer_leaves_summary_and_reports(self):
        invoice = self.sell(4, [self.transfer(100)], self.customer)
        self.act(invoice.payments.get(), 'reject')
        summary = services.daily_summary(self.today)
        row = summary['banks'][0]
        self.assertEqual((row['in'], row['count'], row['unverified'], row['rejected']), (D('0'), 0, 0, 1))
        self.assertEqual(summary['credit_sales'], D('100'))
        overall = self.boss.get('/api/reports/sales/').data['overall']
        self.assertEqual((overall['bank_sales'], overall['credit_sales']), (0.0, 100.0))

    def test_walk_in_invoice_can_be_linked_to_a_customer(self):
        invoice = self.sell(4, [self.transfer(100)])
        response = self.act(invoice.payments.get(), 'reject', {'customer': self.customer.pk})
        self.assertEqual(response.data['customer'], self.customer.pk)
        invoice.refresh_from_db()
        self.assertEqual(invoice.customer, self.customer)
        self.assertEqual(self.balance(), D('100'))

    def test_walk_in_invoice_without_customer_is_unpaid(self):
        invoice = self.sell(4, [self.transfer(100)])
        self.assertEqual(self.act(invoice.payments.get(), 'reject').status_code, 200)
        invoice.refresh_from_db()
        self.assertEqual((invoice.paid_amount, invoice.customer), (D('0'), None))
        with self.assertRaises(services.PaymentError):
            services.create_sale_return(
                invoice=invoice, items=[{'invoice_item': invoice.items.get(), 'quantity': 1}],
                refund_method='cash', user=self.manager)

    def test_other_customer_is_refused(self):
        other = Customer.objects.create(name='آخر', phone='2')
        payment = self.sell(4, [self.transfer(100)], self.customer).payments.get()
        self.assertEqual(self.act(payment, 'reject', {'customer': other.pk}).status_code, 400)

    def test_returned_to_account_then_rejected_nets_to_zero(self):
        invoice = self.sell(4, [self.transfer(100)], self.customer)
        self.return_to_account(invoice, 4)
        self.act(invoice.payments.get(), 'reject')
        self.assertEqual(self.balance(), D('0'))

    def test_undo_restores_everything(self):
        invoice = self.sell(4, [self.transfer(100)], self.customer)
        payment = invoice.payments.get()
        self.assertEqual(self.act(payment, 'unreject').status_code, 400)
        self.act(payment, 'reject')
        self.assertEqual(self.act(payment, 'reject').status_code, 400)
        self.assertEqual(self.act(payment, 'verify').status_code, 400)
        self.assertEqual(self.act(payment, 'unreject').status_code, 200)
        invoice.refresh_from_db()
        self.assertEqual((invoice.paid_amount, invoice.credit_amount, invoice.payment_method),
                         (D('100'), D('0'), 'bank'))
        self.assertEqual(self.balance(), D('0'))
        self.assertEqual(self.act(payment, 'verify').status_code, 200)

    def test_only_unverified_incoming_transfers_by_privileged(self):
        invoice = self.sell(4, [self.transfer(60), {'method': 'cash', 'amount': '40'}], self.customer)
        bank, cash = invoice.payments.get(method='bank'), invoice.payments.get(method='cash')
        self.assertEqual(self.act(cash, 'reject').status_code, 400)
        self.assertEqual(self.act(bank, 'reject', client=self.client_for(self.employee)).status_code, 403)
        self.act(bank, 'verify')
        self.assertEqual(self.act(bank, 'reject').status_code, 400)
        refund = services.create_sale_return(
            invoice=invoice, items=[{'invoice_item': invoice.items.get(), 'quantity': 1}],
            refund_method='bank', user=self.manager, bank_account=self.bank, reference_id='OUT-1',
        ).payments.get()
        self.assertEqual(self.act(refund, 'reject').status_code, 400)

    def test_reference_stays_reserved(self):
        self.act(self.sell(1, [self.transfer(25)], self.customer).payments.get(), 'reject')
        with self.assertRaisesMessage(services.PaymentError, 'تحويل مرفوض'):
            self.sell(1, [self.transfer(25)], self.customer)

    def test_closed_day_snapshot_is_kept(self):
        payment = self.sell(4, [self.transfer(100)], self.customer).payments.get()
        close = services.close_day(day=self.today, counted_cash=0, user=self.manager)
        self.assertEqual(self.act(payment, 'reject').status_code, 200)
        close.refresh_from_db()
        self.assertEqual(D(close.summary['banks'][0]['in']), D('100'))
        self.assertEqual(services.daily_summary(self.today, 0)['expected_cash'], close.expected_cash)

    def test_status_filters(self):
        payment = self.sell(1, [self.transfer(25)], self.customer).payments.get()
        self.sell(1, [self.transfer(25, 'TX-2')], self.customer)
        self.act(payment, 'reject')
        ids = lambda value: [row['id'] for row in self.boss.get(f'/api/payments/?verified={value}').data['results']]
        self.assertEqual(ids('rejected'), [payment.pk])
        self.assertEqual(len(ids('0')), 1)
        self.assertNotIn(payment.pk, ids('0'))
