"""
اختبارات إصلاحات تدقيق ديسمبر 2026: رصيد الإشعار المزيف، إدارة الحسابات، دور
أول مدير، الأيام غير المقفلة، وخروج ثمن التوريد من الصندوق.
"""

from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.utils import timezone

from api import services
from api.models import (
    BankAccount, Customer, DailyClose, Expense, Payment, StockMovement, SupplyDeal,
)

from .tests import PASSWORD, BaseAPITestCase

User = get_user_model()
NEW_PASSWORD = 'Xk9$mQ2Lp7nR'


class CriticalFixTestCase(BaseAPITestCase):

    def setUp(self):
        super().setUp()
        self.bank = BankAccount.objects.create(name='بنكك', account_number='1')
        self.customer = Customer.objects.create(name='عابر', phone='0911111111')
        self.today = timezone.localdate()

    def transfer(self, amount, reference='TX-1'):
        return {
            'method': 'bank', 'amount': str(amount), 'bank_account': self.bank,
            'reference_id': reference, 'sender_account_number': '99',
        }

    def sell(self, quantity=1, payments=None, customer=None):
        return services.create_invoice(
            cashier=self.employee, customer=customer, payments=payments,
            items=[{'spare_part': self.part, 'quantity': quantity}],
        )

    def return_to_account(self, invoice, quantity):
        return services.create_sale_return(
            invoice=invoice, items=[{'invoice_item': invoice.items.get(), 'quantity': quantity}],
            refund_method='account', user=self.manager,
        )

    def move_to(self, obj, day, field='created_at'):
        """نقل حركة إلى ظهر يوم سابق (الحقول auto_now_add لا تُمرَّر عند الإنشاء)."""
        moment = services.day_bounds(day)[0] + timedelta(hours=12)
        type(obj).objects.filter(pk=obj.pk).update(**{field: moment})


class UnverifiedCreditTests(CriticalFixTestCase):

    def test_unverified_transfer_credit_is_not_spendable(self):
        invoice = self.sell(4, [self.transfer(100)], self.customer)
        self.return_to_account(invoice, 4)
        self.assertEqual(services.customer_balance(self.customer), Decimal('-100.00'))
        with self.assertRaisesMessage(services.PaymentError, 'غير مطابقة'):
            self.sell(1, [], self.customer)

        payment = Payment.objects.get(kind=Payment.Kind.SALE)
        response = self.client_for(self.manager).post(f'/api/payments/{payment.pk}/verify/')
        self.assertEqual(response.status_code, 200)
        self.sell(4, [], self.customer)
        self.assertEqual(services.customer_balance(self.customer), Decimal('0.00'))

    def test_unverified_collection_credit_is_not_spendable(self):
        self.customer.credit_limit = Decimal('100')
        self.customer.save()
        invoice = self.sell(4, [], self.customer)
        services.record_collection(customer=self.customer, user=self.manager, **self.transfer(100))
        self.return_to_account(invoice, 4)
        # الرصيد غير المؤكد لا يوسّع الحد: 100 مسموحة، و125 مرفوضة.
        with self.assertRaises(services.PaymentError):
            self.sell(5, [], self.customer)
        self.sell(4, [], self.customer)

    def test_cash_credit_stays_spendable(self):
        invoice = self.sell(4, [{'method': 'cash', 'amount': '100'}], self.customer)
        self.return_to_account(invoice, 4)
        self.sell(4, [], self.customer)

    def test_unverified_transfer_does_not_shrink_credit_limit(self):
        self.customer.credit_limit = Decimal('100')
        self.customer.save()
        self.sell(4, [self.transfer(100)], self.customer)
        self.sell(4, [], self.customer)


class UserManagementTests(CriticalFixTestCase):

    def patch_user(self, target, data, actor=None):
        return self.client_for(actor or self.manager).patch(f'/api/users/{target.pk}/', data, format='json')

    def test_disabling_ends_the_session(self):
        client, _ = self.login_client('emp1')
        self.assertEqual(client.get('/api/auth/me/').status_code, 200)
        response = self.patch_user(self.employee, {'is_active': False})
        self.assertEqual((response.status_code, response.data['is_active']), (200, False))
        self.assertEqual(client.get('/api/auth/me/').status_code, 401)
        self.assertNotEqual(self.login_client('emp1')[1].status_code, 200)

        self.assertEqual(self.patch_user(self.employee, {'is_active': True}).status_code, 200)
        self.assertEqual(self.login_client('emp1')[1].status_code, 200)

    def test_password_reset_replaces_password_and_sessions(self):
        client, _ = self.login_client('emp1')
        response = self.patch_user(self.employee, {'password': NEW_PASSWORD})
        self.assertEqual(response.status_code, 200, response.data)
        self.assertNotIn('password', response.data)
        self.assertEqual(client.get('/api/auth/me/').status_code, 401)
        self.assertEqual(client.post('/api/auth/refresh/').status_code, 401)
        self.assertNotEqual(self.login_client('emp1', PASSWORD)[1].status_code, 200)
        self.assertEqual(self.login_client('emp1', NEW_PASSWORD)[1].status_code, 200)

    def test_weak_password_is_rejected(self):
        response = self.patch_user(self.employee, {'password': '12345678'})
        self.assertEqual(response.status_code, 400)
        self.assertIn('password', response.data)

    def test_manager_cannot_lock_himself_out(self):
        self.assertEqual(self.patch_user(self.manager, {'is_active': False}).status_code, 400)
        self.assertEqual(self.patch_user(self.manager, {'role': 'employee'}).status_code, 400)
        self.assertEqual(self.client_for(self.manager).delete(f'/api/users/{self.manager.pk}/').status_code, 400)
        self.assertEqual(self.patch_user(self.manager, {'first_name': 'علي'}).status_code, 200)

    def test_superuser_is_protected_from_managers(self):
        root = User.objects.create_superuser('root', password=PASSWORD)
        self.assertEqual(self.patch_user(root, {'password': NEW_PASSWORD}).status_code, 400)
        self.assertEqual(self.client_for(self.manager).delete(f'/api/users/{root.pk}/').status_code, 400)
        self.assertEqual(self.patch_user(self.manager, {'is_active': False}, actor=root).status_code, 200)

    def test_superuser_starts_as_manager(self):
        root = User.objects.create_superuser('root', password=PASSWORD)
        self.assertEqual(root.role, 'manager')
        self.assertEqual(self.client_for(root).get('/api/users/').status_code, 200)
        self.assertEqual(User.objects.create_user('plain', password=PASSWORD).role, 'employee')


class UnclosedDaysTests(CriticalFixTestCase):

    def close(self, day, counted):
        return services.close_day(day=day, counted_cash=counted, user=self.manager)

    def test_missed_day_is_carried_and_reported(self):
        self.close(self.today - timedelta(days=3), Decimal('200'))
        missed = self.today - timedelta(days=2)
        self.move_to(self.sell(4, [{'method': 'cash', 'amount': '100'}]).payments.get(), missed)
        Expense.objects.create(date=missed, category='ترحيل', amount=Decimal('30'), created_by=self.manager)

        summary = self.client_for(self.manager).get('/api/daily-summary/').data
        self.assertEqual(Decimal(summary['opening_cash']), Decimal('270.00'))
        self.assertEqual(summary['unclosed_days'], [missed.isoformat()])
        self.assertEqual(self.close(self.today, Decimal('270')).difference, Decimal('0.00'))

        # بعد إقفال اليوم الفائت نفسه لا يبقى ما يُنبَّه إليه.
        DailyClose.objects.filter(date=self.today).delete()
        self.close(missed, Decimal('260'))
        summary = services.daily_summary(self.today)
        self.assertEqual((summary['opening_cash'], summary['unclosed_days']), (Decimal('260.00'), []))

    def test_no_previous_close_starts_from_zero(self):
        self.move_to(self.sell(4, [{'method': 'cash', 'amount': '100'}]).payments.get(),
                     self.today - timedelta(days=2))
        summary = services.daily_summary(self.today)
        self.assertEqual((summary['opening_cash'], summary['unclosed_days']), (Decimal('0'), []))


class SupplyPaymentTests(CriticalFixTestCase):

    def supply(self, **data):
        return self.client_for(self.supervisor).post('/api/supply-deals/', {
            'supplier': self.supplier.pk, 'spare_part': self.part.pk,
            'quantity_added': 2, 'purchase_price': '15', **data,
        }, format='json')

    def test_cash_supply_leaves_the_drawer(self):
        self.assertEqual(self.supply(payment_method='cash').status_code, 201)
        summary = services.daily_summary(self.today, Decimal('100'))
        self.assertEqual((summary['cash_purchases'], summary['expected_cash']),
                         (Decimal('30.00'), Decimal('70.00')))

    def test_bank_supply_shows_as_outgoing(self):
        missing = self.supply(payment_method='bank')
        self.assertEqual(missing.status_code, 400)
        response = self.supply(payment_method='bank', bank_account=self.bank.pk)
        self.assertEqual(response.data['bank_account_name'], 'بنكك')
        summary = services.daily_summary(self.today)
        self.assertEqual((summary['expected_cash'], summary['banks'][0]['out']),
                         (Decimal('0'), Decimal('30.00')))

    def test_unpaid_and_external_supplies_do_not_touch_the_drawer(self):
        for method in ('', 'credit', 'external'):
            self.assertEqual(self.supply(payment_method=method).status_code, 201)
        self.assertEqual(services.daily_summary(self.today)['expected_cash'], Decimal('0'))

    def test_closed_day_blocks_cash_supply_and_its_reversal(self):
        deal_id = self.supply(payment_method='cash').data['id']
        services.close_day(day=self.today, counted_cash=Decimal('0'), user=self.manager)
        self.assertEqual(self.supply(payment_method='cash').status_code, 400)
        self.assertEqual(self.client_for(self.manager).delete(f'/api/supply-deals/{deal_id}/').status_code, 400)
        self.assertTrue(SupplyDeal.objects.filter(pk=deal_id).exists())
        self.assertEqual(StockMovement.objects.filter(spare_part=self.part).count(), 1)
        self.assertEqual(self.supply(payment_method='credit').status_code, 201)

    def test_missed_day_supply_is_carried(self):
        services.close_day(day=self.today - timedelta(days=3), counted_cash=Decimal('200'), user=self.manager)
        deal = SupplyDeal.objects.get(pk=self.supply(payment_method='cash').data['id'])
        self.move_to(deal, self.today - timedelta(days=1), 'date_received')
        self.assertEqual(services.default_opening_cash(self.today), Decimal('170.00'))
