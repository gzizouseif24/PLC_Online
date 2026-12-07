"""Simulated S7-1200 running the tank demo program, in virtual time, for tools/s71200_tank_test.py --sim.

Same calls as plc_online.protocols.s7tcp.S71200 (read_many, write_bit, write_bytes) plus now() / sleep().
The program follows the description given for the demo; the real CPU is the reference.
The offsets of Auto_Mode .. Alarm_Word here are an assumption (Bools packed after valve_cmd, then Int, Word).
"""
import struct

SCAN = 0.01


class TankSim:
    OFFSETS = {"Auto_Mode": (10, 1), "Auto_Pumps": (10, 2), "Auto_Valve": (10, 3), "Step": (12, None),
               "Alarm_Word": (14, None)}

    def __init__(self, pump_rate=2.0, valve_rate=3.0, fault_delay=5.0, mix_time=5.0):
        self.db = bytearray(16)
        self.q = 0
        self.t = 0.0
        self.pump_rate, self.valve_rate, self.fault_delay, self.mix_time = pump_rate, valve_rate, fault_delay, mix_time
        self.prev_start = [0, 0, 0]
        self.fault_timer = [0.0, 0.0, 0.0]
        self.mix = 0.0
        self.was_auto = 0
        self.level = 50.0
        self._put_level()

    # ---- clock ----
    def now(self):
        return self.t

    def sleep(self, dt):
        end = self.t + max(0.0, dt)
        while self.t + 1e-9 < end:
            self._scan(min(SCAN, end - self.t))

    # ---- S71200 calls ----
    def read_many(self, requests):
        self._scan(0.004)                                  # one request takes a few ms
        out = []
        for area, db, start, count in requests:
            src = self.db if area == "DB" and db == 1 else bytes([self.q]) if area == "Q" else None
            out.append(0x0A if src is None or start + count > len(src) else bytes(src[start:start + count]))
        return out

    def write_bit(self, area, byte, bit, value, db=0):
        assert area == "DB" and db == 1, "le test n'ecrit que dans DB1"
        self.db[byte] = self.db[byte] | 1 << bit if value else self.db[byte] & ~(1 << bit) & 0xFF
        self._scan(0.004)

    def write_bytes(self, area, start, data, db=0):
        assert area == "DB" and db == 1 and start == 6, "le test n'ecrit que Level dans DB1"
        self.db[6:10] = data
        self.level = struct.unpack(">f", data)[0]
        self._scan(0.004)

    def close(self):
        pass

    # ---- program ----
    def _bit(self, byte, bit):
        return self.db[byte] >> bit & 1

    def _set(self, byte, bit, v):
        self.db[byte] = self.db[byte] | 1 << bit if v else self.db[byte] & ~(1 << bit) & 0xFF

    def _put_level(self):
        self.db[6:10] = struct.pack(">f", self.level)

    def _scan(self, dt):
        self.t += dt
        self.level = struct.unpack(">f", self.db[6:10])[0]
        auto = self._bit(10, 1)
        step = struct.unpack(">h", self.db[12:14])[0]
        any_fault = any(self._bit(b, 5) for b in (0, 2, 4))
        if not auto or any_fault:
            step = 0
        elif step == 0:
            step = 1
        elif step == 1 and self.level >= 80:
            step, self.mix = 2, 0.0
        elif step == 2:
            self.mix += dt
            if self.mix >= self.mix_time:
                step = 3
        elif step == 3 and self.level <= 20:
            step = 1
        running = []
        for i, b in enumerate((0, 2, 4)):
            start, stop, reset, sim = (self._bit(b, k) for k in range(4))
            run, fault = self._bit(b, 4), self._bit(b, 5)
            if not auto:
                if self.was_auto:
                    run = 0                                    # leaving auto: pumps stop
                if start and not self.prev_start[i]:
                    run = 1
                if stop:
                    run = 0
            else:
                run = 1 if step == 1 else 0
            self.prev_start[i] = start
            if run and sim:
                self.fault_timer[i] += dt
                if self.fault_timer[i] >= self.fault_delay - 1e-9:
                    fault = 1
            else:
                self.fault_timer[i] = 0.0
            if reset and not sim:
                fault = 0
            if fault:
                run = 0
            self._set(b, 4, run)
            self._set(b, 5, fault)
            running.append(run)
        if any(self._bit(b, 5) for b in (0, 2, 4)) and auto:
            step = 0
            for b in (0, 2, 4):
                self._set(b, 4, 0)
            running = [0, 0, 0]
        self.was_auto = auto
        valve = (step == 3) if auto else self._bit(10, 0)
        self.level += (sum(running) * self.pump_rate - (self.valve_rate if valve else 0)) * dt
        self.level = min(100.0, max(0.0, self.level))
        self._put_level()
        self._set(10, 2, step == 1)
        self._set(10, 3, step == 3)
        self.db[12:14] = struct.pack(">h", step)
        alarm = (self.level >= 95) | (self.level <= 5) << 1
        for k, b in enumerate((0, 2, 4)):
            alarm |= self._bit(b, 5) << (2 + k)
        self.db[14:16] = struct.pack(">H", alarm)
        self.q = running[0] | running[1] << 1 | running[2] << 2 | int(valve) << 3
