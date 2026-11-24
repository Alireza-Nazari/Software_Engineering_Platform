import unittest

from shipments import Shipment


class ShipmentTests(unittest.TestCase):
    def test_standard_numbers(self) -> None:
        parcel = Shipment(3)
        self.assertEqual((parcel.cost_cents(), parcel.delivery_days()), (550, 5))

    def test_express_numbers(self) -> None:
        parcel = Shipment(3, express=True)
        self.assertEqual((parcel.cost_cents(), parcel.delivery_days()), (1400, 1))

    def test_upgrade_keeps_the_same_object(self) -> None:
        parcel = Shipment(3)
        watcher = parcel
        parcel.upgrade_to_express()
        self.assertIs(watcher, parcel)
        self.assertEqual(watcher.cost_cents(), 1400)

    def test_weight_change_reaches_the_service(self) -> None:
        parcel = Shipment(3, express=True)
        parcel.weight_kg = 4
        self.assertEqual(parcel.cost_cents(), 1500)


if __name__ == "__main__":
    unittest.main()
