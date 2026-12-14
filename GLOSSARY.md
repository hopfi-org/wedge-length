# wedge-length

Records how far a golfer hits each club with each swing length during practice, so they know their real distances.

## Language

**Golfer**:
The one person whose shots the app records. There is exactly one per installation.
_Avoid_: User profile, player, account

**Session**:
One practice outing that the golfer starts and closes by hand, recording its start and end time. At most one session is open at a time.
_Avoid_: Round, workout, practice

**Club**:
An iron or a wedge, picked from a fixed catalogue (irons 2–9, PW, wedges by loft), with an optional name of the golfer's choosing. No other kinds of club exist in the app.
_Avoid_: Stick, iron (when wedges are meant too)

**Bag**:
The clubs available for new shots. A club removed from the bag is retired: it keeps its shots and can be put back.
_Avoid_: Club set, inventory

**Shot**:
One well-struck ball hit during a session. It records its own club, swing length and at least one of carry or total. The golfer simply doesn't record mishits.
_Avoid_: Stroke, attempt, series, set, mishit

**Carry**:
How far the ball flies before it first lands.
_Avoid_: Flight distance, air distance

**Total**:
How far the ball ends up after flying and rolling.
_Avoid_: Total distance, roll distance, overall

**Swing length**:
How far back the golfer swings for a shot. It is one of ¼, ½, ¾ or full.
_Avoid_: Clock position, partial swing, stroke type

**Distance matrix**:
The statistics view. It has one cell per club × swing length showing the median carry, median total, shot count and min–max range.
_Avoid_: Gapping chart, yardage book, stats table

**Distance unit**:
Metres or yards, chosen once by the golfer. It is the unit all distances are entered and shown in, and values are never converted between units.
_Avoid_: Measurement system
