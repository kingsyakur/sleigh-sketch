export const words = `
advent calendar|angel|antlers|apple cider|arctic fox|armchair|avalanche|bakery|bell|berry wreath|blizzard|bobble hat|bonfire|bow|box of chocolates
cabin|candle|candy cane|carol singers|carrot nose|chestnut|chimney|christmas cracker|christmas tree|cinnamon roll|cocoa mug|cookie cutter|cookie jar|cozy socks|cranberry
decorated street|dog sled|door wreath|dreidel|drum|earmuffs|eggnog|elf|elf hat|evergreen|family photo|festive jumper|figgy pudding|fireplace|fireworks
flannel pajamas|fluffy blanket|forest trail|frosted window|frozen lake|fruitcake|garland|gift bag|gift tag|gingerbread house|gingerbread man|globe|golden star|gravy boat|grinch
gumdrop|hand warmer|happy new year|holly|hot chocolate|ice castle|ice cube|ice fishing|ice rink|ice skates|ice sculpture|icicle|igloo|jingle bells|knitted scarf
latke|letter to santa|log cabin|lollipop|mailbox|maple syrup|marshmallow|menorah|milk and cookies|mince pie|mistletoe|mittens|moose|mountain lodge|music box
new year countdown|north pole|northern lights|nutcracker|old lantern|ornament|oven gloves|paper crown|paper snowflake|partridge|peppermint bark|pine cone|polar bear|polar express|popcorn garland
present|puffin|quilt|reindeer|ribbon|roasted turkey|rocking horse|rudolph|santa|santa boots|santa hat|santa sack|santas workshop|scarf|secret santa
sequin dress|sled|sleigh|sleigh tracks|snow angel|snow boots|snow cave|snow globe|snow leopard|snow shovel|snowball|snowball fight|snowboard|snowflake|snowman
snowplow|snowshoe|sparkler|star cookie|stocking|sugar cookie|teddy bear|thermos|tinsel|toy train|tree farm|tree topper|warm blanket|wax seal|wick
wind chime|winter coat|winter market|winter village|wooden skis|wool sweater|wrapping paper|wreath|yeti|yule log
`.trim().split(/[|\n]/)

export const normalize = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, '')
