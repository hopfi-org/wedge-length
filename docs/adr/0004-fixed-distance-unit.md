# The distance unit is fixed and never converted

The golfer picks metres or yards once, on first start. After that the unit can't be changed: the only way to switch is to delete all data. Stored distances are plain numbers in that unit, and the app never converts them.

A JSON export records its unit. Importing a file whose unit differs from the installation's unit is rejected.
