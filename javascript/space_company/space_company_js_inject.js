// JavaScript to auto-run the game "Space Company":
// https://sparticle999.github.io/SpaceCompany/

/*jslint devel*/        // allow console.log()
/*jslint white */       // allow odd whitespace
/*global $ */           // jQuery defines "$"

//
// TERMS OF ART:
//
//      Category:
//          the things at the top of the page (Resources, Solar System, ...)
//      Item:
//          the things down the left bar which appear when you click a Category
//          (Metal, Gems; Science production, Technologies; ...)
//          Called an Item b/c most of them are a physical good you possess
//      Page:
//          the things on the right side which appear when you click an Item
//          Named after the corresponding Item (Metal, Gems, ...)
//      Clack:
//          the things on each Page that allow you to purchase something
//          (Gain 1, Storage Upgrade, Miner, Heavy Drill ...)
//
// I will want to rename my functions and variables to match this list.

var tick_seconds = 0.1;

var DEBUG = false;
var DEBUG_tick = false;
var TEST = false;
var auto_request = false;
var auto_gain = false;

var prior_cick_time;

// global variable
var tick_id;
var dying = false;

// tick_start is way lower, so it can call tick()
function tick_stop() {
    "use strict";
    if (tick_id) {
        clearInterval(tick_id);
        console.warn("tick stop", tick_id);
        tick_id = 0;
        dying = true;
    }
}

var pane_descriptors = {
    Interstellar:   "#interstellarTab_pane",
    // Machine:     "#machineTab",
    Nonexistent:    "#TestingOnly",
    Research:       "#research",
    Resources:      "#resources",
    "Sol Center":   "#solCenterPage",
    "Solar System": "#solarSystem",
    Stargaze:       "#stargazeTab_pane",
    Wonders:        "#wonder"
};

function from_number(value) {
    "use strict";
    var mult_idx = 0;
    while (value > 1000) {
        mult_idx += 1;
        value /= 1000;
    }
    value = Math.round(value * 1000) / 1000;    // round to 3 places
    var value_int = Math.round(value);
    if (value === value_int) {
        value = value_int;       // convert to type int if exact value
    }
    const multipliers = ["", "K", "M", "B", "T", "???"];
    var multiplier_str = multipliers[mult_idx];
    var answer = value.toString() + multiplier_str;
    return answer;
}

function to_number(orig_value) {
    "use strict";
    if (typeof orig_value !== 'string') {
        // console.log('to_number(): ignoring non-string', orig_value);
        return orig_value;
    }
    var value = orig_value;

    if (value === "Dormant") { return 0; }
    if (value === "Activated") { return 1; }

    if (value === "Not Built") { return 0; }
    if (value === "Built") { return 1; }

    if (value === "N/A") { return ""; }
    if (value === "n/a") { return ""; }

    value = value.replaceAll(",", "");
    value = value.replaceAll("/", "");   // Energy comes preceeded by "/" for some reason
    value = value.trim();                // and a million spaces
    if (value === "") {
        return "";
    }
    var answer = parseFloat(value);
    var multiplier_str = value.replace(/^-?[0-9.]*/, "");
    var multiplier = 1;
    switch(multiplier_str.toLowerCase()) {
        case "":    multiplier = 1;             break;  // 1 thousand
        case "k":   multiplier = 1000;          break;  // 1 thousand
        case "m":   multiplier = 1000000;       break;  // 1 million
        case "b":   multiplier = 1000000000;    break;  // 1 billion
        case "t":   multiplier = 1000000000000; break;  // 1 trillion
        default:
            throw new Error("to_number(): Invalid multiplier '" + multiplier_str + "' (" + orig_value + "->" + value + ") ");
    }
    // if (DEBUG) console.log("to_number:", value, multiplier_str, multiplier, answer);
    answer *= multiplier;
    answer = Math.round(answer);
    return answer;
}

function toHHMMSS(total_sec) {
    "use strict";
    if (total_sec === "INF") {
        return total_sec;
    }
    var days    = Math.floor(total_sec / 3600 / 24);
    var hours   = Math.floor(total_sec / 3600) % 24;
    var minutes = Math.floor(total_sec / 60) % 60;
    var seconds = Math.floor(total_sec % 60);

    days    = days.toString();
    hours   = hours.toString();   if (hours.length   < 2) { hours   = "0" + hours;   }
    minutes = minutes.toString(); if (minutes.length < 2) { minutes = "0" + minutes; }
    seconds = seconds.toString(); if (seconds.length < 2) { seconds = "0" + seconds; }

    var answers = [hours,minutes,seconds];

    var answer = "#" + days + "d " + answers.join(":").trim();

    answer = answer.replace("#0d ", "");
    answer = answer.replace("#", "");
    return answer;
}

function toElapsedTime(total_sec) {
    "use strict";
    if (total_sec === "INF") {
        return total_sec;
    }
    var days    = Math.floor(total_sec / 3600 / 24);
    var hours   = Math.floor(total_sec / 3600) % 24;
    var minutes = Math.floor(total_sec / 60) % 60;
    var seconds = Math.floor(total_sec % 60);

    if (days) { days += " days"; } else { days = ""; }
    if (hours) { hours += " hour"; } else { hours = ""; }
    if (minutes) { minutes += " min"; } else { minutes = ""; }
    if (seconds) { seconds += " sec"; } else { seconds = ""; }

    var answers = [days,hours,minutes,seconds];

    var answer = answers.join(" ").trim();
    if (answer === "") {
            answer = "0 sec";
    }
    return answer;
}

function jQuery_to_array(jquery_object) {
    "use strict";
    function filter_legal_item(line) {
        var index = line[0];
        if (index === "length") {
            return false;
        }
        if (index === "prevObject") {
            return false;
        }
        return true;
    }
    function map_second_value(line) {
        var item = line[1];
        return item;
    }
    var entries = Object.entries(jquery_object);
    var array = entries
        .filter(filter_legal_item)
        .map(map_second_value)
        ;
    return array;
}

function filter_not_empty(thing) {
    "use strict";
    return thing.length !== 0;
}

// some logic from Underscore UNIQUEID.JS:
var random_id_counter = 0;
function random_id(prefix) {
    "use strict";
    var id = "";
    random_id_counter += 1;
    id = random_id_counter + "";
    return prefix ? prefix + id : id;
}

function unused_random_id(prefix) {
    "use strict";
    var id = "";
    while (id === "") {
        id = random_id(prefix);
        if ( $( "#" + id ).length ) {
            // console.log("Skip used ID '" + id + "'");
            id = "";
        }
    }
    return id;
}

function uniqueId(ob, prefix) {
    "use strict";
    if (ob === "") {
        return "";
    }
    const ID = "id";
    // console.log('uniqueId(ob):', ob);
    var id = ob.attr(ID);
    if (id === undefined) {
        id = unused_random_id("uniq-" + prefix + '-');
        ob.attr(ID, id);
    }
    return id;
}

var debug_classes = '';
function add_classes_remove_others(ob, classAddList, classRemoveList, ob_name) {
    "use strict";

    var old_classes = ob.attr("class");

    classAddList.forEach(function(add_me) {
        ob.addClass(add_me);
    });
    classRemoveList.forEach(function(remove_me) {
        if (!classAddList.includes(remove_me)) {
            ob.removeClass(remove_me);
        }
    });

    var new_classes = ob.attr("class");

    if ((debug_classes === ob_name) || (debug_classes === 'all')) {
        if (old_classes !== new_classes) {
            console.warn(
                "debug classes:", ob_name,
                "(" + old_classes + "->" + new_classes + ")",
                "+" + classAddList + " -", classRemoveList
            );
        }
    }
}

function add_class_remove_others(ob, className, classRemoveList, ob_name) {
    "use strict";
    var classAddList = [];
    if (className) {
        classAddList.push(className);
    }
    return add_classes_remove_others(ob, classAddList, classRemoveList, ob_name);
}

function panesdesc_2_allowed(pane_descriptors, tabs_available) {
    "use strict";
    var pane_entries = Object.entries(pane_descriptors);

    var panes_allowed = pane_entries.filter(function(entry) {
        const [pane_heading, pane_desc] = entry;
        if (DEBUG) { console.log("debug: entry", entry, "values", pane_heading, pane_desc); }

        var available = tabs_available.includes(pane_heading);
        if (! available) {
            if (DEBUG) {console.warn("Skip unavailable tab", pane_heading);}
            return false;
        }
        return true;
    });

    return panes_allowed;
}

function panesdesc_2_left_trs(tabs_available) {
    "use strict";

    var panes_allowed = panesdesc_2_allowed(pane_descriptors, tabs_available);

    var available_panes = panes_allowed.map(function(entry) {
        const [pane_heading, pane_desc] = entry;
        // console.log("pane_heading, pane_desc", pane_heading, pane_desc);
        var tab = $( pane_desc + " > .container" );
        // console.log('tab', tab);
        var trs = tab
            .children("table")
            .children("tbody")
            .children("tr")
            ;
        trs = jQuery_to_array(trs);
        // console.log('trs', trs);
        var tr_obs = trs.map(function(tr) {
            return $( tr );
        });
        var trs_allowed = tr_obs.filter(function(tr) {
            var is_hidden = tr.hasClass('hidden');
            return (! is_hidden);
        });

        return [pane_heading, trs_allowed];
    });

    var leftbar = Object.fromEntries(available_panes);

    return leftbar;
}

function tr_to_tds(tr) {
    "use strict";
    tr = $( tr );
    var tr_id = uniqueId(tr, 'tr-left');
    var tds = tr.children('td');
    tds = jQuery_to_array(tds);
    return [tr_id, tds];
}

function td_to_spans(td) {
    "use strict";
    td = $( td );
    var spans = td.children('span');
    spans = jQuery_to_array(spans);
    return spans;
}

function cleanup_substance_name_simple(name) {
    "use strict";
    return name
        .trim()
        .toLowerCase()
        .replace("inside the ", "")
        .replace("the ","")
        .replace("comms", "communication")
        .replace("stargate", "stargate room")
        .replace("room room", "room")
        .replace("dyson swarms and sphere", "dyson segments")
        // .replace("launch rocket", "rocket a")
        .replace("space rocket", "rocket")
        .replace(" production", "")
        .replace(": dormant", "")
        .replace(": activated", "")
        .replaceAll("-", "_")
        .replaceAll(" ", "_")
        ;
}

function cleanup_substance_name(name, pane_heading) {
    "use strict";
    name = name.trim();

    if (name === "Plasma") {
        if (pane_heading === "Sol Center") {
            // Disambiguate "Resource/Plasma" from "Sol Center/Plasma":
            name += " Unlock";
        }
    }

    return cleanup_substance_name_simple(name);
}

function textlist_2_substance(pane_heading, tr_id, texts) {
    "use strict";
    // if (pane_heading === "Sol Center") {
    //     console.warn('t2s(): Sol Center, texts=', texts);
    // }
    var substance = {};
    var A, B;
    switch (texts.length) {
    case 1:
        substance.name = texts[0];
        substance.count = "";
        // substance.rate = 0;
        // substance.max = "";
        break;
    case 2:
        substance.name = texts[0];
        substance.count = to_number(texts[1]);
        substance.rate = 0;
        substance.max = "";
        // if (pane_heading === "Sol Center") {
        //     console.warn('t2s(): Sol Center, substance=', substance);
        // }
        break;
    case 3:
        substance.name = texts[0];
        A = to_number(texts[1]);
        B = to_number(texts[2]);
        switch (substance.name) {
        case "Antimatter":
        case "Rocket Fuel":
        case "Science Production":
            substance.count = B;
            substance.rate = A;
            substance.max = "";
            break;
        case "Dark Matter":
            substance.count = A;
            substance.rate = 0;
            substance.max = A + B;
            break;
        case "Shield Plating":
        case "Engine Unit":
        case "Aerodynamic Sections":
        // case "Rocket A":
            substance.count = A;
            substance.rate = 0;
            substance.max = B;
            break;
        default:
            console.error("T2S():", pane_heading, "3-element texts for invalid tab name '" + substance.name + "'", "texts", texts, "substance", substance);
            return null;
        }
        break;
    case 4:
        substance.name = texts[0];
        substance.rate = to_number(texts[1]);
        substance.count = to_number(texts[2]);
        substance.max = to_number(texts[3]);
        break;
    default:
        console.error('text list of invalid length', texts.length);
        return null;
        // break;
    }
    substance.pane = pane_heading;
    substance.tr_id = tr_id;
    if ((substance.name === "Space Rocket") && (substance.count === "")) {
        var rocket_count = $("#rocketRocketCost").text().trim();
        substance.count = to_number(rocket_count);
    }
    return substance;
}

function get_quantities(tabs_available) {
    "use strict";

    var leftbar = panesdesc_2_left_trs(tabs_available);

    var leftbar_entries = Object.entries(leftbar);

    var substance_list_all = leftbar_entries.map(function(entry) {
        const [pane_heading, trs] = entry;

        // DEBUG = (pane_heading === "Sol Center");

        if (DEBUG) {console.log('GQ(): pane_heading, trs', pane_heading, trs);}
        var tds_list = trs.map(function(tr) {
            var tds = tr_to_tds(tr);
            return tds;
        });
        if (DEBUG) {console.log('GQ() tds_list', tds_list);}

        var texts_list = tds_list.map(function(entry) {
            const [tr_id, td] = entry;
            if (DEBUG) {console.log('    gq(): tr_id', tr_id, 'td', td);}
            var spans = td_to_spans(td);
            var texts = spans.map(function(span) {
                span = $( span );
                var text = span
                    .text()
                    .trim()
                    .replace("/Sec", "")    // remove per-second from rate
                    .replaceAll("/", "")    // Energy comes preceeded by "/"
                    .trim()                 // and a million spaces
                    ;
                return text;
            }).filter(function(span) {
                // remove empty strings
                return span.length > 0;
            });
            return [tr_id, texts];
        }).filter(function(entry) {
            const texts = entry[1];
            // remove empty arrays
            return texts.length > 0;
        });

        var substance_list = texts_list.map(function(entry) {
            const [tr_id, texts] = entry;
            var substance = textlist_2_substance(pane_heading, tr_id, texts);
            // if (pane_heading === "Sol Center") {
            //     console.warn('GQ(): Sol Center, substance=', substance);
            // }
            return substance;
        });

        return substance_list;
    }).flat();

    // DEBUG = true;
    if (DEBUG) {console.log('GQ(): substance_list_all', substance_list_all);}
    // DEBUG = false;

    // pulling the counts from the Interstellar:Rockets page
    // TODO: Instead, we should wait and get this from the Clacks objects
    var plating_count = to_number($("#rocpart_shieldCount").text().trim());
    var engine_count = to_number($("#rocpart_engineCount").text().trim());
    var section_count = to_number($("#rocpart_aeroCount").text().trim());
    // var rocket_ob = $('#rocket');
    // var rocket_text = rocket_ob.text();
    // var rocket_count = (
    //     (rocket_text === "Not Built") ? 0 : 1
    // );
    var fake_substances = [
        // ["Rocket A", rocket_count, 1],
        ["Shield Plating", plating_count, 50],
        ["Engine Unit", engine_count, 25],
        ["Aerodynamic Sections", section_count, 15]
    ];
    fake_substances.forEach(function(fake_item) {
        var new_substance = textlist_2_substance("Rocket Parts (fake)", "NONE", fake_item);
        substance_list_all.push( new_substance );
    });

    var quantities_list = substance_list_all.map(function(substance) {
        var name_clean = cleanup_substance_name(substance.name, substance.pane);
        return [name_clean, substance];
    });
    if (DEBUG) {console.log('GQ(): quantities_list', quantities_list);}

    var quantities = Object.fromEntries(quantities_list);

    // DEBUG = true;
    if (DEBUG) {console.log('GQ(): quantities', quantities);}
    // DEBUG = false;

    return quantities;
}

function check_energy_levels(quantities) {
    "use strict";

    // console.log('quantities:', quantities);
    var energy = quantities.energy;
    // console.log('energy:', energy);

    if (energy === undefined) {
        // energy doesn't exist yet
        return;
    }

    var energy_falling_case = (energy.rate <= 0);

    var energy_deficit_case = (energy.count === 0);

    var add_class;
    var all_energy_classes = [
        "energy-deficit",
        "energy-falling",
        "energy-okay"
    ];

    var game_ob = $("#game");
    if (energy_deficit_case) {
        add_class = "energy-deficit";
    } else if (energy_falling_case) {
        add_class = "energy-falling";
    } else {
        add_class = "energy-okay";
    }
    add_class_remove_others(game_ob, add_class, all_energy_classes, 'game energy');
}

var GLOBAL_known_missing_tabs = [];
function get_tabs_available() {
    "use strict";
    var answer = [];

    var tabList = $("#tabList li");
    $.each(tabList, function(index, value) {
        index = index;
        var ob = $( value );
        var hidden = ob.is(":hidden");
        if (hidden) {
            return;
        }
        var pull_right = ob.hasClass("pull-right");
        if (pull_right) {
            return;
        }
        var label = ob.text().trim();
        answer.push(label);

        var known_label = Object.keys(pane_descriptors).includes(label);
        if (! known_label) {
            if (! GLOBAL_known_missing_tabs.includes(label)) {
                console.log("VISIBLE TAB, UNKNOWN LABEL:", label);
                GLOBAL_known_missing_tabs.push(label);
            }
        }
    });

    return answer;
}

// fails gently if passed a non-object, and
// its output may always call .map or .filter:
function safeEntries(thing) {
    "use strict";
    if (thing === undefined) {
        return [];
    }
    return Object.entries(thing);
}

// creates an object whose keys are from column 1 and where *all* records
// from column 2 are joined into an array:
function arraysFromEntries(arr) {
    "use strict";
    var answer = {};
    arr.forEach(function(entry) {
        const [first, second] = entry;
        if (answer[first] === undefined) {
            answer[first] = [];
        }
        answer[first].push(second);
    });
    return answer;
}

function price_2_pair(price_str) {
    "use strict";
    if (!price_str || price_str.trim() === "") {
        return [];
    }
    // console.log("price_str:", price_str)
    var cleaned = price_str.trim();
    // Find the first space separating the number from the substance name
    var firstSpaceIdx = cleaned.indexOf(" ");
    if (firstSpaceIdx === -1) {
        return [];
    }

    var neededC = cleaned.substring(0, firstSpaceIdx);
    // The rest is the substance name (which might contain internal spaces)
    var substanceC = cleaned.substring(firstSpaceIdx + 1).trim();
    var needed = to_number(neededC);

    // Convert substance name to lowercase and turn any internal spaces into underscores
    var substance = substanceC.toLowerCase().replaceAll(" ", "_");
    if (substance === "gem") { substance = "gems"; }
    var price = [substance, needed];
    // console.log("price:", price);
    return price;
}

function prices_2_priceob(prices_str) {
    "use strict";
    // console.log('debug: prices_2_priceob(', prices_str, ')');
    if (!prices_str || prices_str.trim() === "") {
        return {};
    }
    // Split the comma-separated string into individual items (e.g., "278,666 Silver")
    // Using /,\s+/ ensures it splits cleanly on commas followed by spaces,
    // leaving commas inside the numbers (like 278,666) completely untouched.
    var prices_list = prices_str
        .trim()
        .split(/,\s+/)
        ;

    var prices_arr = prices_list.map(price_2_pair);
    var prices_ob = Object.fromEntries(prices_arr);

    return prices_ob;
}

function multiply_price(price_ob, multiplier) {
    "use strict";
    if (multiplier === 1) {
        return price_ob;
    }
    var price_entries = safeEntries(price_ob);
    var updated_price_entries = price_entries.map(function([substance, price]){
        return [substance, price * multiplier];
    });
    var updated_prices_ob = Object.fromEntries(updated_price_entries);
    return updated_prices_ob;
}

function panesdesc_2_panesob(pane_descriptors, tabs_available) {
    "use strict";
    var panes_allowed = panesdesc_2_allowed(pane_descriptors, tabs_available);
    // console.log("panes_allowed:", panes_allowed)

    var panes_array = panes_allowed.map(function(entry) {
        const [pane_heading, pane_desc] = entry;
        var panes = $( pane_desc + " .tab-pane");
        return [pane_heading, panes];
    });
    // console.log("panes_array:", panes_array)

    var panes_ob = Object.fromEntries(panes_array);
    return panes_ob;
}

function set_ob_title_by_string(ob, s) {
    "use strict";
    ob.prop("title", s);
    // console.log("Set ob title", s);
}

function set_ob_title_blank(ob) {
    "use strict";
    set_ob_title_by_string(ob, "");
}

function set_ob_title_by_array(ob, arr) {
    "use strict";
    if (arr.length) {
        var s = arr.join("\n");
        set_ob_title_by_string(ob, s);
    } else {
        set_ob_title_blank(ob);
    }
}

function get_button_raw(td) {
    "use strict";

    var button = td
        .find("button")
        [0];

    if (! button) {
        button = td
            .find("div.btn")
            [0];
    }

    if (! button) {
        return "";
    }

    button = $( button );

    return button;
}

function verify_button(button) {
    "use strict";

    if (button === "") {
        return "";
    }

    if (button.hasClass("destroy")) {
        console.error("destroy button!", button);
        return "";
    }

    if (button.hasClass("btn-warning")) {
        return "";
    }

    if (button.hasClass("disabled")) {
        return "";
    }

    var button_is_hidden = button
        .hasClass("hidden");

    if (button_is_hidden) {
        // console.log("button is hidden", button);
        return "";
    }

    button_is_hidden = button
        .parent()
        .hasClass("hidden");

    if (button_is_hidden) {
        // console.log("button parent is hidden", button.parent())
        return "";
    }

    return button;
}

function get_button(td, purchase) {
    "use strict";

    if (purchase === "Rocket Ship: Built") {
        // no button on already-built rocket ship
        return "";
    }

    if (purchase.includes("(MAX)")) {
        // console.log("found MAX:", purchase);
        return "";
    }

    var found = purchase.match(/:\ [0-9]+\/[0-9]+$/);
    if (found !== null) {
        found = purchase.match(/[0-9]+/g);
        if (found[0] === found[1]) {
            // e.g. "25/25"
            return "";
        }
    }

    var button = get_button_raw(td);
    button = verify_button(button);

    return button;
}

function inputid_2_desired(input_id) {
    "use strict";
    var desired = "";
    if (input_id) {
        var val = $("#" + input_id).val();
        if (val) {
            desired = val.trim();
        }
    }
    return desired;
}

function create_input_and_get_id(button_id, debug_label) {
    "use strict";

    if (button_id === "") {
        // no button: don't create an input
        return "";
    }

    var desired_class = "desired";
    var input_class = button_id;    // yes, using button_id as a class here

    var input = $("." + desired_class + "." + input_class);
    if (input.length === 0) {
        // "input" not found
        if (! button_id) {
            // no button or input --> okay
            return;
        }
        // button but no input: create input
        // console.log(debug_label, "Creating input object:");
        input = $("<input type='textbox' class='" + desired_class + "'/>");
        var button_ob = $("#" + button_id);
        button_ob.after(input);
    } else {
        // "input" is found
        if (! button_id) {
            // input but no button: input is obsolete
            console.warn(debug_label, "Destroying input object:");
            input.remove();
        // } else {
        //     // both button and input: okay
        }
    }
    input.addClass(input_class);

    return uniqueId(input, 'input');
}

function create_display_and_get_id(button_id, debug_label) {
    "use strict";

    if (button_id === "") {
        // no button: don't create a display
        return "";
    }

    var display_class = "display";
    var span_class = button_id;    // yes, using button_id as a class here

    var display = $("." + display_class + "." + span_class);
    if (display.length === 0) {
        // "display" not found
        if (! button_id) {
            // no button or input --> okay
            return;
        }
        // button but no display: create display
        // console.log(debug_label, "Creating display object:");
        display = $("<span class='" + display_class + "'>SET ME</span>");
        var button_ob = $("#" + button_id);
        button_ob.after(display);
    } else {
        // "display" is found
        if (! button_id) {
            // display but no button: display is obsolete
            console.warn(debug_label, "Destroying display object:");
            display.remove();
        // } else {
        //     // both button and display: okay
        }
    }
    display.addClass(span_class);

    return uniqueId(display, 'display');
}

var GLOBAL_known_unknowns = [];
function complain_about_unknown_substances_once(unknown_substances_list) {
    "use strict";
    if (! unknown_substances_list) {
        return;
    }
    var answers = unknown_substances_list.map(function(substance) {
        var seen = (GLOBAL_known_unknowns.includes(substance));
        if (! seen) {
            GLOBAL_known_unknowns.push(substance);
            return true;
        }
        return false;
    });
    if (DEBUG) { console.log('DEBUG: complain answers', answers); }
    return;
}

function get_unknown_substances(prices_ob, quantities) {
    "use strict";

    var prices_list = safeEntries(prices_ob);

    var known_substances_list = Object.keys(quantities);
    // console.log('known_substances_list:', known_substances_list);

    var unknown_substances_list = prices_list.filter(function(entry) {
        const substance = entry[0];
        // console.log('substance:', substance);
        var known_substance = known_substances_list.includes(substance);
        return (! known_substance);
    });
    if (unknown_substances_list.length > 0) {
        var unknown_substances_ob = Object.fromEntries(unknown_substances_list);
        return unknown_substances_ob;
    } else {
        return "";
    }
}

function get_bump_max_ob(costs_ob, quantities) {
    "use strict";
    var costs_list = Object.entries(costs_ob);

    var bump_max_list = costs_list.filter(function([substance, needed]) {
        var item_ob = quantities[substance];
        if (item_ob === undefined) {
            // no such substance: problem
            return true;
        }
        var max_value = item_ob.max;
        if (max_value === "") {
            // no max -> no problem
            return false;
        }
        return (needed > max_value);
    });
    if (bump_max_list.length > 0) {
        var bump_max_ob = Object.fromEntries(bump_max_list);
        return bump_max_ob;
    } else {
        return "";
    }
}

function get_high_cost_and_time_ob(costs_ob, quantities) {
    "use strict";
    var costs_list = Object.entries(costs_ob);

    var high_cost_and_time_list = costs_list.map(function([substance, needed]) {
        var item_ob = quantities[substance];
        if (item_ob === undefined) {
            // no such substance: ignore
            return null;
        }
        var item_count = item_ob.count;
        var item_rate = item_ob.rate;
        if (item_count === "") {
            console.warn('DEBUG: checking high cost for non-counted substance', substance, 'needed', needed, 'count', item_count);
            // no count: ignore
            return null;
        }
        var remaining = needed - item_count;
        if (remaining <= 0) {
            // have enough already: ignore
            return null;
        }

        var time_left;
        if (item_rate <= 0) {
            time_left = "INF";
        } else {
            time_left = remaining / item_rate;
        }

        return [substance, needed, time_left];
    }).filter(function(entry) {
        return entry !== null;
    });

    if (high_cost_and_time_list.length > 0) {
        var high_cost_list = high_cost_and_time_list.map(
            function(entry) {
                // label and column 1
                return [ entry[0], entry[1] ];
            }
        );
        var time_list = high_cost_and_time_list.map(
            function(entry) {
                // label and column 2
                return [ entry[0], entry[2] ];
            }
        );
        var high_cost_ob = Object.fromEntries(high_cost_list);
        var time_ob = Object.fromEntries(time_list);
        return [high_cost_ob, time_ob];
    } else {
        return ["", ""];
    }
}

function get_high_rate_ob(rates_ob, quantities) {
    "use strict";
    if (rates_ob === "Need not found") {
        console.error('debug: rates_ob', rates_ob);
        return "";
    }
    var rate_list = Object.entries(rates_ob);

    var high_rate_list = rate_list.filter(function([substance, needed]) {
        var item_ob = quantities[substance];
        if (item_ob === undefined) {
            // no such substance: problem
            return true;
        }
        var rate_value = item_ob.rate;
        if (rate_value === "") {
            console.warn('DEBUG: checking high rate for non-counted substance', substance, 'needed', needed, 'count', rate_value);
            // no rate -> no problem
            return false;
        }
        return (needed > rate_value);
    });
    if (high_rate_list.length > 0) {
        var high_rate_ob = Object.fromEntries(high_rate_list);
        return high_rate_ob;
    } else {
        return "";
    }
}

function details_2_cost_need_make(orig_details, pane_title, purchase, clean_name) {
    "use strict";

    // create cost_need_make object and set failure defaults:
    var c_n_m = {
        cost: "Cost not found",
        need: "Need not found",
        make: "Make not found",
        details_orig: "SET ME",
        details: "SET ME"
    };

    var details = orig_details
        .replaceAll("\n", " ")
        .replaceAll("\t", " ")
        .replaceAll(/\ \ +/g, " ")
        .replaceAll("{", "(")
        .replaceAll("}", ")")
        .replaceAll(":", " -- ")
        ;

    var replacements = {
        "---": [
            /\ [0-9.]+%/g,          // " 99.5%"
            /\[.*\]/g,              // "[3d 23:59:59]"
            /Activate\ .*\ Wonder/g,
            /Rebuild\ .*\ Wonder/g,

            "Activate Portal",
            "Donate Resources",
            "Unlock Dyson Sphere Research",
            "Unlock EMC Machine Research",
            "Unlock Plasma Research",

            // misuse of "uses" or "produces":
            "produces a lot of power",
            "produces Gems at intense speeds",
            "Uses fission to create large amounts of power",
            "uses nano-fibres",

            // misuse of " for ":
            "allow for easy",
            "allow for enough",
            "allows for a massive increase",
            "allows for launching",
            "asteroids for gold",
            "axe for your woodcutter",
            "batteries for all",
            "beneficial for your",
            "blueprints for this",
            "designed for mining",
            "enough for at least",
            "field for pieces",
            "for this knowledge",       // NOTE: also in "}" section
            "game for tools",
            "machines, for powerful",
            "machines, for propulsion",
            "makes up for in",
            "necessary for Tier",
            "need for demolishing",
            "need for fuel",
            "pickaxe for your miner",
            "power for your",
            "produce for each unit of",
            "return for building",
            "return for your",
            "search for Titanium",
            "science) for each Dark Matter",
            "shovel for your woodburner",
            "source for your",
            "store it for later use",
            "TARDIS, for short",
            "upgrade for dark matter",
            "Uranium for easy",
            "used for advanced",
            "used for building",
            "used for many",
            "used for nuclear",
            "used for super-cooling",
            "useful for automatic",
            "useful for inter-star-system",
            "Wonders, for complex",

            // misuse of "out of":
            "heat out of the ingredients",
            "landings out of atmospheres",
            "transportation out of deep",

            "ZZZ LAST NO COMMA"
        ],
        "}{COST:": [
            /Distance\ --\ \ [0-9]*[.][0-9]*\ [(]/g,

            "Costs:",
            "Costs -- ",    // we've replaced colons with em-dashes above ...
            "costs -- ",    // ...
            "Costs ",
            "Cost:",
            "Cost -- ",     // ... so this is what really matches now
            "Cost ",
            "created by infusing",
            "He requests a pyramid containing",
            "He requests a tower consisting of",
            "He requires that you donate",
            "However, it requires",
            "It requires",
            "out of",
            "The Overlord wishes for a cube made up of",
            "This requires",

            "ZZZ LAST NO COMMA"
        ],
        "}{MAKE:": [
            "it can produce",
            "It will produce",
            "it will produce",
            "Produces",
            "produces",
            ", produces ",
            "that can produce",
            "They produce",

            "ZZZ LAST NO COMMA"
        ],
        "}{NEED:": [
            "They use",
            "Uses",
            ", uses ",

            "ZZZ LAST NO COMMA"
        ],
        "}{OTHER:": [
            " for ",            // close SOMETHING, open INVERSE

            "ZZZ LAST NO COMMA"
        ],
        "}": [
            /$/g,
            /[)]/g,

            ". ",
            "each second",
            "every second",
            "for this knowledge",           // NOTE: also in "misuse of for" section
            "Improves relationship by",
            "in total",
            "per second",
            "to acquire his methods",
            "to assemble the",
            "to be given this technology",
            "to build the",
            "to create the",
            "to unlock this technology",

            "ZZZ LAST NO COMMA"
        ],
        ZZZ: ["ZZZ LAST NO COMMA"]
    };

    // things which have neither a Need nor a Make section:
    const purchase_ignore_both = [
        "Basic Energy Production",
        "Batteries",
        "Plasma Storage Units",
        'PSUs',
        "Storage Upgrade",
        "Storage Upgrades",
        // -----
        "Battery Efficiency",
        "Energy Efficiency",
        "Resource Efficiency",
        "Science Efficiency",
        // -----
        "Research",
        "Activate Portal",
        "Activate Wonder",
        "Energetic Wonder",
        "Meteorite Wonder",
        "Precious Metals Wonder",
        "Rebuild Antimatter Wonder",
        "Rebuild Communication Wonder",
        "Rebuild Rocket Wonder",
        "Rebuild Stargate Wonder",
        "Technological Wonder",
        // -----
        "Astronomical Breakthrough",
        "Dyson Segment",
        "Interstellar Radar Scanner",
        "Rocket Ship: Not Built",
        "Rocket Ship: Built",
        "Aerodynamic Sections",
        "Engine Unit",
        "Shield Plating",
        "Rebirth",
        "Respec",
        // -----
        "ZZZ LAST NO COMMA"
    ];

    const purchase_ignore_need = [
        "Empowered Blowtorch",
        "Explorer",
        "Gem Miner",
        "Grinder",
        "Heat Resistant Crucible",
        "Helium Drone",
        "Hydrogen Collector",
        "Ice Pickaxe",
        "Miner",
        "Native Moon Worker",
        "Rocket Droid",
        "Scout Ship",
        "Small Pump",
        "Solar Panels",
        "Vacuum Cleaner",
        "Woodcutter",
        // -----
        "Dyson Ring",
        "Dyson Swarm",
        "Dyson Sphere",
        // -----
        "ZZZ LAST NO COMMA"
    ];

    const purchase_ignore_make = [
        // "none yet",
    ];

    const pane_ignore_both = [
        "dark_matter",
        "rocket",
        "technologies",
        // -----
        "moon",
        "venus",
        "mars",
        "asteroid_belt",
        "wonder_station",
        "jupiter",
        "saturn",
        "pluto",
        "kuiper_belt",
        "sol_scientific_center",
        "military",
        "travel",
        // -----
        "carnelian_resistance",
        "prasnian_empire",
        "hyacinite_congregation",
        "kitrinos_corporation",
        "moviton_syndicate",
        // -----
        "ZZZ LAST NO COMMA"
    ];

    const pane_ignore_need = [
        "science",
        // -----
        "ZZZ LAST NO COMMA"
    ];

    const pane_ignore_make = [
        // none yet
    ];

    // set success defaults for each Page or Clack that doesn't need a data type:
    if (pane_title === "energy_mass_conversion") {
        if (purchase !== "Research") {
            // does not have Costs section
            c_n_m.cost = "";
        }
    }

    if (purchase === "Rocket Ship: Built") {
        // does not have Costs section anymore after being built
        c_n_m.cost = "";
    }

    // if (pane_title === "travel") {
    //     // Interstellar.
    //     // does not have Costs section
    //     c_n_m.cost = "";
    // }

    if (details === "") {
        // details is now blank: return nothing
        c_n_m.cost = "";
        c_n_m.need = "";
        c_n_m.make = "";
    }

    if (purchase.includes("gain_")) {
        c_n_m.cost = "";    // some, e.g. Plasma, do have a cost; if so, that overrides this
        c_n_m.need = "";
        c_n_m.make = "";
    }

    // ignore, by "purchase"
    if (purchase_ignore_need.includes(clean_name)) {
        c_n_m.need = "";
    }

    if (purchase_ignore_both.includes(clean_name)) {
        c_n_m.need = "";
        c_n_m.make = "";
    }

    if (purchase_ignore_make.includes(clean_name)) {
        c_n_m.make = "";
    }

    // ignore, by "pane"
    if (pane_ignore_need.includes(pane_title)) {
        c_n_m.need = "";
    }

    if (pane_ignore_both.includes(pane_title)) {
        c_n_m.need = "";
        c_n_m.make = "";
    }

    if (pane_ignore_make.includes(pane_title)) {
        c_n_m.make = "";
    }

    details = details.replaceAll(" and ", ", ");
    details = details.replaceAll(" with ", ", ");

    // search for begin/end of each data type:
    safeEntries(replacements).forEach(function([new_string, target_list]) {
        target_list.forEach(function(target_string) {
            details = details.replaceAll(target_string, new_string);
        });
    });

    // clean up data
    details = details
        .replaceAll(/[\-\ .]+[}]/g, "}")    // dashes, spaces, or periods before a close-bracket
        .replaceAll(/[}][}]+/g, "}")        // two close-brackets become one
        ;
    const JUNK = "JUNK:";
    details = JUNK + details;
    var sections = details
        .split("{")
        .filter(filter_not_empty)
        ;
    if (dying) {
        console.log('DEBUG sections:', sections);
    }
    var cleaned = sections.map(
        function(section){
            var fragments = section
                .split("}")
                .filter(filter_not_empty)
                ;
            if (fragments.length > 1) {
                fragments = fragments.map(function(frag, idx) {
                    if (idx === 0) {
                        return frag.trim();
                    }
                    // console.warn('extra junk section', details, fragments, frag);
                    return JUNK + frag;
                });
            }
            return fragments;
        })
        .flat()
        .filter(filter_not_empty)
        ;
    if (dying) {
        console.log('DEBUG cleaned:', cleaned);
    }

    var answers = cleaned.map(function(section) {
        var pieces = section.split(":");
        if (pieces.length > 2) {
            // shouldn't be possible, since we've replaced colons with em-dashes above
            console.error('pieces > 2', pieces);
            throw new Error('D2c_n_m(): found extra colon in a section');
        }
        return pieces;
    });
    if (dying) {
        console.log('DEBUG answers:', answers);
    }

    // if (pane_title === "travel") {
    //     // Interstellar.
    //     console.log('orig_details:', orig_details);
    //     console.log('details:', details);
    //     console.log('answers:', answers);
    // }

    var answers_lowercase = answers.map(function([label, data]) {
        return [label.toLowerCase(), data];
    });
    if (dying) {
        console.log('DEBUG answers_lowercase:', answers_lowercase);
    }

    var c_n_m_entries = arraysFromEntries(answers_lowercase);
    if (dying) {
        console.log('DEBUG c_n_m_entries [A]:', c_n_m_entries);
    }

    var c_n_m_keys = Object.keys(c_n_m_entries);
    var prior_key = "";
    c_n_m_keys.forEach(function(key) {
        var value_arr = c_n_m_entries[key];
        var value_str = value_arr
            .map(function(s) { return s.trim(); })
            .join(", ")   // must match prices_2_priceob!
            ;
        if (key === "other") {
            if (prior_key === "") {
                console.error('got an OTHER without a PRIOR!');
                console.warn('key:', key, 'value_str:', value_str);
                console.log('answers:', answers);
                console.log('details:', details);
                console.log('pane_title:', pane_title);
                tick_stop();
            } else if (prior_key === "make") {
                key = "need";
            } else if (prior_key === "need") {
                key = "make";
            } else {
                console.error('got an OTHER with an INVALID PRIOR:', prior_key);
                console.warn('key:', key, 'value_str:', value_str);
                console.log('answers:', answers);
                console.log('details:', details);
                console.log('pane_title:', pane_title);
                tick_stop();
            }
        }
        if ((key === "make") || (key === "need")) {
            prior_key = key;
        }
        if (key === "junk") {
            c_n_m[key] = value_str;
        } else {
            try {
                c_n_m[key] = prices_2_priceob(value_str);
            } catch (e_const) {
                var e = e_const;
                if (!(e instanceof Error)) {
                    e = new Error(e);
                }
                console.error(e.message);
                console.warn('key:', key, 'value_str:', value_str);
                console.log('answers:', answers);
                console.log('details:', details);
                console.log('pane_title:', pane_title);
                tick_stop();
            }
        }
    });
    if (dying) {
        console.log('DEBUG c_n_m_entries [B]:', c_n_m_entries);
    }

    c_n_m.details = details;

    var make = c_n_m.make;
    if (make === "") {
        make = {};
    }
    var make_entries = Object.entries(make);
    var make_entry;

    switch(make_entries.length) {
      case 0:
        c_n_m.make_item = "";
        c_n_m.make_count = 0;
        break;
      case 1:
        make_entry = make_entries[0];
        c_n_m.make_item = make_entry[0];
        c_n_m.make_count = make_entry[1];
        break;
      default:
        c_n_m.make_item = "ERROR: make.length > 1";
        c_n_m.make_count = make_entries.length;
    }

    if (dying) {
        console.log('DEBUG c_n_m [B]:', c_n_m);
    }

    // And now mark the process as *not* dying anymore:
    dying = false;

    return c_n_m;
}

function set_display_value(display_id, value) {
    "use strict";
    if (display_id) {
        var display = $('#' + display_id);
        if (value) {
            // NOTE: this bracket MUST be here, to separate this from the Costs section:
            value = "[" + value + "]";
        }
        display.text(value);
    }
}

function ratchet(compare) {
    "use strict";
    const values = [
        1, 5, 10, 25, 50, 75,
        100, 125, 150, 200, 250,
        500, 1000, 2000, 3000, 4000, 5000,
        6000, 7000, 8000, 9000, 10000
    ];
    var found = values.find(function(element) {return element > compare;});
    // console.log('ratchet', compare, found);
    return found;
}

function set_object_value(id, value) {
    "use strict";
    var ob = $( "#" + id );
    ob.val(value);
}

function compose_clack_object(pane_title, purchase, details, current_ob, button_ob, tr_id, clack_type) {
    "use strict";
    var clack = {};
    clack.name = purchase;
    clack.type = clack_type;

    var clean_name = purchase
        .replace(' / ', '')
        .replace(/\ \(MAX\)$/, '')
        .replace(new RegExp("/[0-9]*$"), "")    // remove "/NN" from end
        .replace(new RegExp(": [0-9]*$"), "")   // remove ": NN" from end
        .replace(/[#0-9]+$/, "")                // remove "#N" or "NN" from end
        .replace(/^Tier\ [0-9]+\ /, '')
        .replace(/^T[0-9]+\ /, '')
        .replace(/#$/, '')
        .trim();
    clack.clean_name = clean_name;

    clack.pane_title = pane_title;

    // XYZZY

    if (clack.pane_title === "science") {
        clack.type = "science";
    }

    if (clack.pane_title === "technologies") {
        clack.type = "technologies";
    }

    if (clack.pane_title === "wonder_station") {
        clack.type = "wonder";
    }

    if (clack.name.match(/Rebuild\ .*\ Wonder/)) {
        clack.type = "wonder";
    }

    if (clack.pane_title === "rocket") {
        // "Build rocket", for exploring the solar system
        clack.type = "rocket";
    }

    // if (clack.pane_title === "rockets") {
    //     // I don't remember what this is: let's find out with a scream test
    //     clack.type = "rocket";
    // }

    if (clack.name === "Activate Portal") {
        clack.type = "wonder";
    }

    if (clack.name === "Activate Wonder") {
        var activate_what = ":" + clack.pane_title;
        clack.name += activate_what;
        clack.clean_name += activate_what;
        clack.type = "wonder";
    }

    if (clack.name === "Exploration") {
        var explore_where = ":" + clack.pane_title;
        clack.name += explore_where;
        purchase = clack.name;
        clack.clean_name += explore_where;
        clack.type = "explore";
    }

    if (clack.name === "Research") {
        var research_what = ":" + clack.pane_title;
        clack.name += research_what;
        clack.clean_name += research_what;
        clack.type = "research";
    }

    var current;
    if (current_ob === "") {
        current = "0";
    } else {
        current = current_ob
            .text()
            .trim();
    }
    clack.current = to_number(current);

    var button_id = uniqueId(button_ob, 'btn');
    clack.button_id = button_id;
    var button_text = "";
    var multiplier = 1;

    if (button_ob !== "") {
        button_text = button_ob.text().trim();
        clack.button_text_DEBUG = button_text;
        if (clack_type === "gain") {
            if (button_text.includes("20")) {
                multiplier = 20;
                clack.button_multiplier_DEBUG = multiplier;
            }
        }
    }
    var input_id = create_input_and_get_id(button_id, pane_title + "/" + purchase);
    clack.input_id = input_id;

    clack.desired = inputid_2_desired(input_id);
    if (clack.desired) {
        var first_char = clack.desired[0];
        var remainder = clack.desired.substring(1); // all but the first char
        var total;
        var new_desired;
        switch(first_char) {
            case '+':
                total = ratchet(clack.current);
                new_desired = '=' + total;

                console.warn('Ratchet', clack.current, '=>', total, '(', new_desired, ')');
                set_object_value(clack.input_id, new_desired);
                clack.desired = "";
                break;

            case '=':
                total = to_number(remainder);
                clack.desired = total - clack.current;

                console.warn('Equal', clack.current, '=>', total, '(', clack.desired, ')');
                set_object_value(clack.input_id, clack.desired);
                clack.desired = "";
                break;

            case '-':
            case '0':
                // do nothing
                break;

            case '1':
            case '2':
            case '3':
            case '4':
            case '5':
            case '6':
            case '7':
            case '8':
            case '9':
                clack.desired = to_number(clack.desired);
                if (clack.desired < 0) {
                    // don't allow negative values
                    clack.desired = "";
                }
                break;

            default:
                throw new Error('Invalid first char of clack.desired "' + first_char + '"');
        }
    }
    clack.click_requested = ((clack.desired > 0) ? 1 : 0);

    var display_id = create_display_and_get_id(button_id, pane_title + "/" + purchase);
    clack.display_id = display_id;

    clack.details = details;
    clack.orig_details = details;

    var cost_need_make = details_2_cost_need_make(details, pane_title, purchase, clean_name);

    clack.cost = multiply_price(cost_need_make.cost, multiplier);
    // if (TEST) {
    //     if (pane_title === "rocket") {
    //         console.warn('cnm.cost:', cost_need_make.cost, 'x', multiplier, '=clack.cost:', clack.cost);
    //     }
    // }
    clack.need = cost_need_make.need;
    clack.make = cost_need_make.make;
    clack.make_item = cost_need_make.make_item;
    clack.make_count = cost_need_make.make_count;
    clack.junk = cost_need_make.junk;

    clack.details = cost_need_make.details;

    clack.tr_id = tr_id;

    return clack;
}

/*
    clack = {
        // Set by tr_2_clack_raw():

        "name": "Storage Upgrade #12/25",
        "clean_name": "Storage Upgrade",
        "pane_title": "Metal"

        "current": 0,
        "desired": 25,        // == actually "how many MORE should we get"
        "click_requested": 1, // == 1 if desired > 0

        "button_id": "uniq-btn-28",
        "input_id": "uniq-input-99",

        "desired": 12,
        "click_requested": 1,

        "cost": "" | {list of substances with count},

        "need": "" | {list of substances with count},

        "make": "" | {list of substances with count},
        "make_item": "energy",
        "make_count": 1,

        "details": "description including Costs, Make, and Need",

        "tr_id": "heliumStorageUpgrade",

        // ----------------------------------------------------------------

        // Set by update_clack_fields():

        "unknown": [list of substances],
        "bump_max": "" | {list of substances with count},
        "high_cost": "" | {list of substances with count},
        "high_rate": "" | {list of substances with count},

        "clickable": "no_button|unknown|bump_max|high_rate|high_cost|OK",

        "type": "normal|gain|storage|dyson",    // TODO: should add some types here

        "details": << usually deleted >>
    };
*/

function create_dyson_clack(pane_title, dyson_product, dyson_subpage, details_end_str, dyson_current_id, dyson_max_id, dyson_button_ob) {
    "use strict";
    dyson_subpage = $( dyson_subpage );
    var dyson_tr_id = uniqueId(dyson_subpage);
    var dyson_details = dyson_subpage
        .text()
        .trim()
        ;

    if (details_end_str !== "") {
        var position = dyson_details.search(details_end_str);
        if (position === -1) {
            throw new Error("dyson_segments: Invalid dyson_details (should contain '" + details_end_str + "'): " + dyson_details);
        }
        dyson_details = dyson_details.slice(0, position);
    }

    var dyson_current_ob = $( dyson_current_id );
    dyson_button_ob = $( dyson_button_ob );

    if (dyson_max_id !== "") {
        var dyson_max_ob = $( dyson_max_id );
        var dyson_current_val = to_number(dyson_current_ob.text().trim());
        var dyson_max_val = to_number(dyson_max_ob.text().trim());
        if (dyson_current_val >= dyson_max_val) {
            // console.warn('dyson sphere counts: compare', dyson_current_val, dyson_max_val, 'MAX REACHED');
            dyson_button_ob = "";
            dyson_product += " (MAX)";
        }
    }

    // console.warn('compose_clack_object()', pane_title, dyson_product, dyson_details, dyson_current_ob, dyson_button_ob, dyson_tr_id, "dyson");
    var dyson_clack = compose_clack_object(pane_title, dyson_product, dyson_details, dyson_current_ob, dyson_button_ob, dyson_tr_id, "dyson");
    // console.warn('compose_clack_object()', dyson_clack);

    return dyson_clack;
}

function tr_2_clack_raw(tr, pane_title) {
    "use strict";
    var button_ob;
    var clack;
    var clack_type = "normal";      // should depend on pane_title

    // if (pane_title === "technologies") {
    //     clack_type = "science";
    // }

    tr = $( tr );
    // TODO: this once threw an error:
    // Uncaught TypeError: can't assign to property "id" on -1.8359385912006677e+289: not an object
    // I have no idea how the $() fn returned a number ?!?
    var tr_id = uniqueId(tr, 'tr-right');

    var details = tr
        .find("td > span")
        .text()
        .trim()
        ;
    var h5 = tr
        .find("td > h5")
        .text()
        .trim()
        ;
    if (h5) {
        // Travel section e.g. "Alpha Centauri":
        // console.warn('found h5:', h5, details, tr_id);
        details = h5;
    }

    var td = tr.find("td");

    var h3 = tr.find("h3");
    var purchase = h3
        .text()
        .trim()
        ;

    if (! purchase) {
        // no H3 value: either HR#0, or an invalid HR.
        button_ob = td.find("hide.gainButton > div.btn-default");
        if (button_ob.length === 0) {
            return null;
        }
        purchase = "gain_" + pane_title;
        clack = compose_clack_object(pane_title, purchase, details, "", button_ob, tr_id, "gain");
        return clack;
    }
    var is_hidden = tr.hasClass("hidden");
    if (is_hidden) {
        /* if (DEBUG) */ console.warn(pane_title, purchase, "HIDDEN");
        return null;
    }
    if (pane_title === "energy_mass_conversion") {
        if (purchase !== "Research") {
            return null;
        }
    }
    if (pane_title === "dyson_segments") {
        if (purchase !== "Research") {
            // this is where we wire in the special Dyson Sphere code

            var dyson_page = tr.find('td').find('> span');
            var dyson_buttons = dyson_page.find('button');
            var dyson_spans = dyson_page.find('span').not('.display');

            if (dyson_buttons.length !== 10) {
                console.error('THROWING ERROR');
                console.error("dyson_buttons", dyson_buttons.length + ")", dyson_buttons);
                throw new Error("dyson_segments: Invalid dyson_buttons.length (should be 10)");
            }
            if (dyson_spans.length !== 19) {
                console.error('THROWING ERROR');
                console.error("dyson_spans", dyson_spans.length + ")" , dyson_spans);
                throw new Error("dyson_segments: Invalid dyson_spans.length (should be 19)");
            }

            var dyson_objects = [];

            //////////////////////////
            // Construction clack:  //
            //////////////////////////

            dyson_objects.push(
                create_dyson_clack(
                    pane_title,
                    "Dyson Segment",
                    dyson_page,
                    "Build Dyson Segment",
                    "#dysonPieces2",
                    "",
                    dyson_buttons[0]
                )
            );

            //////////////////////////
            // Ring clack:          //
            //////////////////////////

            dyson_objects.push(
                create_dyson_clack(pane_title,
                    "Dyson Ring",
                    dyson_spans[6],
                    "",
                    "#ring",
                    "",
                    dyson_buttons[4]
                )
            );

            //////////////////////////
            // Swarm clack:         //
            //////////////////////////

            dyson_objects.push(
                create_dyson_clack(
                    pane_title,
                    "Dyson Swarm",
                    dyson_spans[10],
                    "",
                    "#swarm",
                    "",
                    dyson_buttons[6]
                )
            );

            //////////////////////////
            // Sphere clack:        //
            //////////////////////////

            dyson_objects.push(
                create_dyson_clack(
                    pane_title,
                    "Dyson Sphere",
                    dyson_spans[15],
                    "",
                    "#sphere",
                    "#sphereMax",
                    dyson_buttons[8]
                )
            );

            // console.warn('dyson_objects', dyson_objects);

            return dyson_objects;
        }
    }

    var current_ob = h3
        .find("span");

    button_ob = get_button(td, purchase);

    if (purchase === "Storage Upgrade") {
        clack_type = "storage";
    }

    clack = compose_clack_object(pane_title, purchase, details, current_ob, button_ob, tr_id, clack_type);

    return clack;
}

function update_clack_fields(clack, pane_title, quantities) {
    "use strict";

    if (clack === null) {
        return clack;
    }

    // console.log('quantities:', quantities);

    var unknown_substances_list = [
        get_unknown_substances(clack.need, quantities),
        get_unknown_substances(clack.make, quantities),
        get_unknown_substances(clack.cost, quantities)
    ];

    // console.log('unknown_substances_list:', unknown_substances_list);

    var unknown_substances_entry_list = unknown_substances_list.map(function(unknown_ob) {
        return safeEntries(unknown_ob);
    }).flat();

    var unknown_substances_ob = Object.fromEntries(unknown_substances_entry_list);
    var unknown_substances = Object.keys(unknown_substances_ob);

    complain_about_unknown_substances_once(unknown_substances);
    if (unknown_substances.length) {
        if (DEBUG) { console.warn("cost of UNKNOWN SUBSTANCES:", pane_title, clack.name, unknown_substances); }
    } else {
        unknown_substances_ob = "";
    }
    clack.unknown = unknown_substances_ob;

    clack.bump_max = get_bump_max_ob(clack.cost, quantities);

    var high_cost_and_time = get_high_cost_and_time_ob(clack.cost, quantities);
    const [high_cost, high_cost_time] = high_cost_and_time;
    clack.high_cost = high_cost;
    clack.high_cost_time = high_cost_time;

    clack.high_rate = get_high_rate_ob(clack.need, quantities);

    // var substance = cleanup_substance_name(clack.clean_name);

    // // ##### XYZZY #####
    // if (substance) {
    //     var q = quantities[substance];
    //     if (q) {
    //         if (TEST) {
    //             // console.log('DEBUG: substance=', substance, 'q=', q);
    //         }

    //         clack.max = q.max;
    //         clack.current_q = q.count;
    //     } else {
    //         if (pane_title === "rocket") {
    //             if (TEST) {
    //                 // console.log('DEBUG: substance=', substance, 'NO q=', q);
    //             }
    //         }
    //     }
    // } else {
    //     if (TEST) {
    //         console.error('DEBUG: no substance=', substance);
    //     }
    // }

    if (clack.button_id === "") {
        clack.clickable = "no_button";
    }
    // TODO: else if current is at max, clickable is also "no_button"
    else if (clack.unknown !== "") {
        clack.clickable = "unknown";
    }
    else if (clack.bump_max) {
        clack.clickable = "bump_max";
    }
    else if (clack.high_rate) {
        clack.clickable = "high_rate";
    }
    else if (clack.high_cost) {
        clack.clickable = "high_cost";
    }
    else {
        clack.clickable = "OK";
    }

    if (
        clack.cost !== "Cost not found"
        && clack.make !== "Make not found"
        && clack.need !== "Need not found"
    ) {
        clack.details = "";
    }

    return;
}

function trsob_2_clacksob(trs_ob) {
    "use strict";
    var clack;
    var trs_array = Object.entries(trs_ob);
    var clacks_array = trs_array.map(function([pane_title, trs]) {
        if (DEBUG) {console.log("DEBUG GMO", pane_title);}
        var clacks = trs.map(function(tr) {
            // console.log("DEBUG idx", "tr", tr)
            clack = tr_2_clack_raw(tr, pane_title);
            return clack;
        })
        .filter((ob) => ob !== null)
        .flat()
        ;
        return [pane_title, clacks];
    });
    clacks_array.sort();
    var clacks_ob = Object.fromEntries(clacks_array);
    return clacks_ob;
}

var GLOBAL_known_skip_page = [];
function panesob_2_trsob(panes_ob, quantities) {
    "use strict";
    var NONLOCAL_pane_heading;

    function filter_not_hidden(tr) {
        tr = $( tr );
        var is_hidden = tr.hasClass("hidden");
        if (is_hidden) {
            return false;
        }
        return true;
    }

    function map_pane_to_title_and_trs(pane, pane_heading) {
        pane = $( pane );
        var trs = pane.find("tr");
        trs = jQuery_to_array(trs);
        trs = trs.filter(filter_not_hidden);
        var tr0 = trs[0];
        tr0 = $( tr0 );
        var h2 = tr0.find("h2");
        var pane_title = cleanup_substance_name(
            h2.text(),
            pane_heading
        );

        var available_substances = Object.keys(quantities);

        var known_title = (available_substances.includes(pane_title));
        if (! known_title) {
            var page_designator = NONLOCAL_pane_heading + "/" + pane_title;
            var known_skip = (GLOBAL_known_skip_page.includes(page_designator));
            if (! known_skip) {
                console.warn("Skip", page_designator);
                GLOBAL_known_skip_page.push(page_designator);
            }
            return [];
        }

        return [pane_title, trs];
    }

    function map_panes_ob_to_all_titles_and_trs(entry) {
        const [pane_headingC, panesC] = entry;
        NONLOCAL_pane_heading = pane_headingC;
        var panes_array = jQuery_to_array(panesC);
        var pane_data = panes_array.map(function(pane) {
            return map_pane_to_title_and_trs(pane, pane_headingC);
        });

        return pane_data;
    }

    var panes_ob_array = Object.entries(panes_ob);
    var trs_array = panes_ob_array
        .map(map_panes_ob_to_all_titles_and_trs)
        .flat()
        ;
    trs_array = trs_array.filter(function(row) {
        return row.length > 0;
    });
    var trs_ob = Object.fromEntries(trs_array);
    return trs_ob;
}

function get_clacks_ob(pane_descriptors, tabs_available, quantities) {
    "use strict";
    var panes_ob = panesdesc_2_panesob(pane_descriptors, tabs_available);
    var trs_ob = panesob_2_trsob(panes_ob, quantities);
    var clacks_ob = trsob_2_clacksob(trs_ob);

    return clacks_ob;
}

function filter_clacks_by(clacks_list, filter_column) {
    "use strict";

    if (clacks_list === undefined) {
        return "";
    }

    var answer_list = clacks_list.map(function(clack) {
        var filter = clack[filter_column];
        return [filter, clack];
    });

    var answer = arraysFromEntries(answer_list);

    return answer;
}

function choose_leftmost(things) {
    "use strict";
    return things[0];
}

function choose_rightmost(things) {
    "use strict";
    return things[things.length - 1];
}

function choose_random(things) {
    "use strict";
    var i = Math.floor(Math.random() * things.length);
    return things[i];
}

function filter_field_equal(clacks_list, field_name, skip_value) {
    "use strict";
    clacks_list = clacks_list.filter(function(clack) {
        if (clack[field_name] !== skip_value) {
            // console.log("FF(==) skip", field_name, skip_value, clack);
            return false;
        }
        return true;
    });
    return clacks_list;
}

function filter_field_not_equal(clacks_list, field_name, skip_value) {
    "use strict";
    clacks_list = clacks_list.filter(function(clack) {
        if (clack[field_name] === skip_value) {
            // console.log("FF(!=) skip", field_name, skip_value, clack);
            return false;
        }
        return true;
    });
    return clacks_list;
}

function choose_best_requested(clacks_list) {
    "use strict";
    var clacks_requested_by_type = filter_clacks_by(clacks_list, "type");
    var clacks_dyson = clacks_requested_by_type.dyson;
    if (clacks_dyson) {
        var dyson_stuff_clacks = filter_field_not_equal(clacks_dyson, "clean_name", "Dyson Segment");
        if (dyson_stuff_clacks.length > 0) {
            var dyson_clacks_by_make_count = filter_clacks_by(dyson_stuff_clacks, "make_count");
            var dyson_make_counts = Object.keys(dyson_clacks_by_make_count);
            var dyson_max_make_count = Math.max(...dyson_make_counts);
            var correct_dyson_to_click_jQuery = dyson_clacks_by_make_count[dyson_max_make_count];
            var correct_dyson_to_click_DOM = correct_dyson_to_click_jQuery[0];
            return correct_dyson_to_click_DOM;
        }
        var dyson_segment_clacks = filter_field_equal(clacks_dyson, "clean_name", "Dyson Segment");
        if (dyson_segment_clacks.length > 0) {
            var dyson_segment_ob = dyson_segment_clacks[0];
            return dyson_segment_ob;
        }
    }
    var clacks_by_item = filter_clacks_by(clacks_list, "make_item");
    var all_items = Object.keys(clacks_by_item);
    var random_item = choose_random(all_items);
    var clacks_with_that_item = clacks_by_item[random_item];
    // console.log('CBR(): MBI=', clacks_by_item);
    // console.log('CBR(): items=', all_items);
    // console.log('CBR(): choosing rightmost of the', clacks_with_that_item.length, 'Clacks making', random_item);
    return choose_rightmost(clacks_with_that_item);
}

var DEBUG_dyson = false;

function choose_best_dyson_and_desired(clack_type_dyson) {
    "use strict";

    const NOOP = ["", 0];

    var clack_dyson_by_name = filter_clacks_by(clack_type_dyson, "clean_name");

    var dyson_segment_jquery_ob = clack_dyson_by_name['Dyson Segment'];
    if (! dyson_segment_jquery_ob) {
        return NOOP;
    }
    if (! dyson_segment_jquery_ob.length) {
        return NOOP;
    }
    var dyson_segment_dom_ob = dyson_segment_jquery_ob[0];

    var dyson_segment_desired = dyson_segment_dom_ob.desired;
    var dyson_segment_current = dyson_segment_dom_ob.current;

    if (dyson_segment_desired) {
        // Already making Dyson Segments
        if (DEBUG_dyson) {
            console.warn("debug dyson: already makeing segments: desired =", dyson_segment_desired);
            DEBUG_dyson = false;
        }
        return NOOP;
    }

    var dyson_ring_ob = clack_dyson_by_name['Dyson Ring'];
    var dyson_swarm_ob = clack_dyson_by_name['Dyson Swarm'];
    var dyson_sphere_ob = clack_dyson_by_name['Dyson Sphere'];

    var dyson_obs = [dyson_ring_ob, dyson_swarm_ob, dyson_sphere_ob];
    var needed_list = dyson_obs.map(function(dyson_jquery_ob) {
        var dyson_dom_ob = dyson_jquery_ob[0];
        // console.log("DEBUG: dyson_ob:", dyson_dom_ob);
        if (DEBUG_dyson) {
            console.log("DEBUG: dyson_ob:", dyson_dom_ob);
        }
        var ob_desired = dyson_dom_ob.desired;
        ob_desired = (ob_desired ? 1 : 0);
        var cost_per_each = dyson_dom_ob.cost.dyson_segments;
        var product = ob_desired * cost_per_each;
        if (DEBUG_dyson) {
            console.warn("debug dyson: desired, cost, product", ob_desired, cost_per_each, product);
        }
        return product;
    });
    // var needed_total = sum(needed_list);
    var needed_total = needed_list.find((value) => value !== 0);
    if (DEBUG_dyson) {
        console.warn("debug dyson: needed list,total =", needed_list, needed_total);
    }
    if (needed_total === undefined) {
        if (DEBUG_dyson) {
            console.warn("debug dyson: undefined! needed list,total =", needed_list, needed_total);
            DEBUG_dyson = false;
        }
        return NOOP;
    }
    var need_to_add = needed_total - dyson_segment_current;
    // console.log("DEBUG: dyson question: segment_ob=", dyson_segment_dom_ob);
    // console.log("DEBUG: dyson question: needed=", needed_list, "sum=", needed_total, "dyson_current=", dyson_segment_current, "add=", need_to_add);
    if (need_to_add > 0) {
        // console.log("DEBUG: dyson clicking (?)", dyson_segment_jquery_ob, need_to_add);
        if (DEBUG_dyson) {
            console.warn("debug dyson: need_to_add (>0) =", need_to_add);
            DEBUG_dyson = false;
        }
        return [dyson_segment_dom_ob, need_to_add];
    }

    if (DEBUG_dyson) {
        console.warn("debug dyson: need_to_add (<= 0) =", need_to_add);
        DEBUG_dyson = false;
    }

    return NOOP;
}

function choose_best_unrequested(clacks_list) {
    "use strict";

    // var verify_no_storage_upgrades = filter_field_equal(clacks_list, "name", "Storage Upgrade");
    // if (verify_no_storage_upgrades.length) {
    //     tick_stop();
    //     console.error('throwing an error: verify_no_storage_upgrades=', verify_no_storage_upgrades);
    //     throw new Error('we have storage upgrades here');
    // }

    // TODO: use a better method
    return choose_random(clacks_list);
}

function choose_best_gain(clack_type_gain, quantities) {
    "use strict";
    // console.warn('DEBUG: clack_type_gain:', clack_type_gain);
    var gains_with_counts = clack_type_gain.map(function(gain_ob) {
        // console.warn('  DEBUG: gain_ob:', gain_ob);
        if (gain_ob === undefined) {
            console.error("  DEBUG: no because no gain object", gain_ob);
            return [];
        }
        if (gain_ob.type === undefined) {
            var new_gain_ob = gain_ob[0];           // translate jquery->DOM object
            if (new_gain_ob === undefined) {
                console.error("  DEBUG: no because type and [0] undefined", gain_ob);
                return [];
            }

            gain_ob = new_gain_ob;
        }
        // console.log("DEBUG: gain_ob", gain_ob);
        var high_cost = gain_ob.high_cost;
        if (high_cost !== "") {
            // console.log("  DEBUG: no because high cost");
            return [];
        }
        var substance = gain_ob.pane_title;
        var substance_ob = quantities[substance];
        if (! substance_ob) {
            // console.log("  DEBUG: no because no quantity object");
            return [];
        }
        // console.log("  => DEBUG: substance_ob", substance_ob);
        var rate = substance_ob.rate;
        if (rate) {
            // console.log("  DEBUG: no because yes rate");
            return [];
        }
        var max = substance_ob.max;
        var count = substance_ob.count;
        if (count >= max) {
            // console.log("  DEBUG: no because max");
            return [];
        }
        return [gain_ob, count];
    })
    .filter(filter_not_empty)
    ;
    // console.log("DEBUG: gains_with_counts=", gains_with_counts);
    var all_counts = gains_with_counts.map(function(entry) {
        var count = entry[1];
        return count;
    });
    // console.log("  DEBUG: all_counts=", all_counts);
    if (! all_counts.length) {
        // console.log("DEBUG: no gains found");
        return "";
    }
    var min_count = Math.min(...all_counts);
    // console.log("  DEBUG: min_count=", min_count);
    var matching_gains = gains_with_counts.map(function(entry) {
        const [gainC, countC] = entry;
        var gain = gainC;
        if (countC !== min_count) {
            gain = "";
        }
        return gain;
    })
    .filter(filter_not_empty)
    ;
    // console.log("  DEBUG: matching_gains=", matching_gains);

    return choose_random(matching_gains);
}

function suppress_unused_fn_msgs() {
    "use strict";
    if (false) {
        choose_leftmost();
        choose_rightmost();
        filter_field_equal();
        filter_field_not_equal();
        suppress_unused_fn_msgs();
    }
}

function get_all_clacks(tabs_available, quantities) {
    "use strict";
    var clacks_ob = get_clacks_ob(pane_descriptors, tabs_available, quantities);
    if (TEST) {
        console.warn('clacks_ob (before):', clacks_ob);
    }

    var clacks_entries = safeEntries(clacks_ob);
    clacks_entries.forEach(function(entry) {
        const [pane_title, clacks_list] = entry;
        clacks_list.forEach(function(clack) {
            if (TEST) {
                if (pane_title === "rocket") {
                    console.warn('DEBUG: updating clack (before)', 'pane_title', pane_title, 'clack', clack);
                }
            }
            update_clack_fields(clack, pane_title, quantities);
            if (TEST) {
                if (pane_title === "rocket") {
                    console.warn('DEBUG: updating clack (after)', 'pane_title', pane_title, 'clack', clack);
                }
            }
        });
    });
    if (TEST) {
        console.warn('clacks_ob (after):', clacks_ob);
    }

    return clacks_ob;
}

function colorize_clack(clack, class_groups) {
    "use strict";
    var tr = $("#" + clack.tr_id);
    if (!tr.length) {
        return;
    }

    // Declare variables outside the switch
    var pop_up = [];
    var pop_up_unknown, pop_up_bump, max_time, max_substance, high_cost_time, pop_up_cost, pop_up_rate;

    var clickable_class = clack.clickable;

    // Pre-calculate high-cost metrics if present so the switch and popup can both use them
    max_time = 0;
    max_substance = "";
    high_cost_time = clack.high_cost_time || {};

    if (clack.high_cost) {
        safeEntries(clack.high_cost).forEach(function(entry) {
            const substance = entry[0]; // count unused here
            var cost_time = high_cost_time[substance];
            if (cost_time === "INF") {
                max_time = cost_time;
                max_substance = substance;
            } else if (max_time !== "INF") {
                if (cost_time > max_time) {
                    max_time = cost_time;
                    max_substance = substance;
                }
            }
        });
    }

    // --- 1. SWITCH FOR PRIMARY COLOR & DISPLAY VALUE ---
    switch (clack.clickable) {
        case "no_button":
            set_display_value(clack.display_id, "");
            break;

        case "unknown":
            pop_up_unknown = safeEntries(clack.unknown).map(function(entry) {
                const [substance, count] = entry;
                return "Unknown: " + substance + ": " + from_number(count);
            });
            set_display_value(clack.display_id, pop_up_unknown[0]);
            break;

        case "bump_max":
            pop_up_bump = safeEntries(clack.bump_max).map(function(entry) {
                const [substance, count] = entry;
                return substance + ": " + from_number(count);
            });
            set_display_value(clack.display_id, pop_up_bump[0]);
            break;

        case "high_cost":
            set_display_value(clack.display_id, toHHMMSS(max_time) + " " + max_substance);
            break;

        case "high_rate":
            pop_up_rate = safeEntries(clack.high_rate).map(function(entry) {
                const [substance, count] = entry;
                return substance + ": " + from_number(count);
            });
            set_display_value(clack.display_id, pop_up_rate[0]);
            break;

        case "OK":
            set_display_value(clack.display_id, "");
            break;

        default:
            clickable_class = "CLICK_ERROR";
            set_display_value(clack.display_id, "ERROR");
            break;
    }

    // --- 2. ACCUMULATING POPUP LINES (STAINLESS STACKING) ---
    if (clack.clickable === "no_button") {
        pop_up.push("No button");
    }

    if (clack.unknown) {
        pop_up_unknown = safeEntries(clack.unknown).map(function(entry) {
            const [substance, count] = entry;
            return "Unknown: " + substance + ": " + from_number(count);
        });
        pop_up = pop_up.concat(pop_up_unknown);
        pop_up.push("");
    }

    if (clack.bump_max) {
        pop_up_bump = safeEntries(clack.bump_max).map(function(entry) {
            const [substance, count] = entry;
            return substance + ": " + from_number(count);
        });
        pop_up.push("Bump max:");
        pop_up = pop_up.concat(pop_up_bump);
        pop_up.push("");
    }

    // Apply group 1: Clickable state class
    add_class_remove_others(tr, clickable_class, class_groups.clickable, clack.clean_name);

    // High rate comes first if both exist
    if (clack.high_rate) {
        pop_up_rate = safeEntries(clack.high_rate).map(function(entry) {
            const [substance, count] = entry;
            return substance + ": " + from_number(count);
        });
        pop_up.push("High rate/sec:");
        pop_up = pop_up.concat(pop_up_rate);
        pop_up.push("");
    }

    // High cost follows high rate
    if (clack.high_cost) {
        pop_up_cost = safeEntries(clack.high_cost).map(function(entry) {
            const [substance, count] = entry;
            var cost_time = high_cost_time[substance];
            return substance + ": " + from_number(count) + " (" + toElapsedTime(cost_time) + ")";
        });
        pop_up.push("High cost:");
        pop_up = pop_up.concat(pop_up_cost);
        pop_up.push("");
        pop_up.push("MAX: " + toElapsedTime(max_time));
        pop_up.push("");
    }

    if (clack.clickable === "OK" && !clack.unknown && !clack.bump_max && !clack.high_rate && !clack.high_cost) {
        pop_up.push("OK");
    }

    if (clickable_class === "CLICK_ERROR") {
        pop_up.push("ERROR: Unknown clickable state '" + clack.clickable + "'");
    }

    // Trim any trailing blank separator if multiple blocks stacked up
    if (pop_up.length > 1 && pop_up[pop_up.length - 1] === "") {
        pop_up.pop();
    }

    // --- 2. REQUEST GROUP ---
    var request_class = clack.click_requested ? "requested" : "unrequested";
    // NOTE: any problems would be "REQUEST_ERROR"

    pop_up.push(clack.click_requested ? "Requested" : "NOT requested");

    // Apply group 2: Request status class
    add_class_remove_others(tr, request_class, class_groups.request, clack.clean_name);


    // --- 3. TYPE GROUP ---
    var type_class = clack.type;
    var valid_types = [
        "normal", "gain", "storage", "dyson",
        "science", "technologies", "wonder",
        "rocket", "explore", "research"
    ];

    // Apply group 3: Clack flavor/type class
    if (valid_types.includes(type_class)) {
        pop_up.push(type_class.charAt(0).toUpperCase() + type_class.slice(1));
    } else {
        type_class = "TYPE_ERROR";
        pop_up.push("ERROR: Unknown type '" + clack.type + "'");
    }

    add_class_remove_others(tr, type_class, class_groups.type, clack.clean_name);


    // --- FINAL TOOLTIP ASSIGNMENT ---
    set_ob_title_by_array(tr, pop_up);
}

function colorize_all_clacks(all_clacks_list, class_groups) {
    "use strict";
    all_clacks_list.forEach(function(clack) {
        colorize_clack(clack, class_groups);
    });
}

function perform_click(clack, request_classes) {
    "use strict";

    var tr = $( "#" + clack.tr_id );
    add_class_remove_others(tr, "clicking", request_classes, clack.clean_name);
    var button = $( "#" + clack.button_id );
    var desired = clack.desired;
    // console.log('... tr', tr, 'desired', desired, 'button', button);

    var click_time = Math.floor(new Date().getTime() / 1000);
    var elapsed_s = (click_time - prior_cick_time);

    var TIME = toElapsedTime(elapsed_s);
    TIME = "(" + TIME.trim() + ")";

    button.click();
    prior_cick_time = click_time;
    desired -= 1;

    console.log("AUTO-CLICK", TIME, clack.pane_title, clack.name, "(" + clack.desired + "->" + desired + ")");

    if (! desired) {
        desired = "";
    }

    set_object_value(clack.input_id, desired);

    return;
}

function perform_auto_request(clack, desired, request_classes) {
    "use strict";

    var tr = $( "#" + clack.tr_id );
    add_class_remove_others(tr, "auto_request", request_classes, clack.clean_name);
    // var button = $( "#" + clack.button_id );
    // console.log('... tr', tr, 'desired', clack.desired, 'input', input);
    if (clack.desired) {
        console.error("Error!  'desired' is not zero/blank!", clack.desired);
        return;
    }
    if (clack.pane_title === undefined) {
        console.error("AUTO-REQUEST", "invalid clack:", clack);
        return;
    }

    console.warn("AUTO-REQUEST", clack.pane_title, clack.name, "(" + clack.desired + "->" + desired + ")");

    set_object_value(clack.input_id, desired);
    // var input = $( "#" + clack.input_id );
    // input.val(desired);

    return;
}

function emc_tds_to_material(tds) {
    "use strict";

    var price = tds[1].textContent;

    var pair = price_2_pair(price);

    var material = pair[0];
    // var count = pair[1];

    return material;
}

function emc_tds_to_span(tds) {
    "use strict";

    return $( tds[2] ).find('span').first();
}

function emc_tds_to_input(tds) {
    "use strict";

    return $( tds[4] ).find('input');
}

// find the first TR that comes after the current TR in the DOM
// and wrap around if there is no "next"
function emc_tr_next_wrap(tr_current) {
    "use strict";

    var tr_next = tr_current.next('tr');

    if (! tr_next.length) {
        var tbody = tr_current.parent();
        tr_next = tbody.find('tr').first();
    }

    return tr_next;
}

// clear this variable every reload
var mentioned_emc_off = false;

function checkAutoEmc() {
    "use strict";
    // Check if any autoEmc checkboxes are checked
    var checked = $('.autoEmc:checked');
    if (!checked.length) {
        if (!mentioned_emc_off) {
            console.log('No autoEmc checkbox is checked. Exiting.');
            mentioned_emc_off = true;
        }
        return;
    }
    mentioned_emc_off = false;

    // Get the parent TD of the checked checkbox
    var td_current = checked.parent();

    // Check if the TD has the correct class
    if (! td_current.hasClass('autoEmcHide')) {
        console.log('Parent TD does not have class autoEmcHide. Exiting.');
        return;
    }

    // TODO: also check for td_current being hidden here

    // Save the TR record for later use
    var tr_current = td_current.parent();

    var tds_current = tr_current.find('td');

    // var material_current = emc_tds_to_material(tds_current);
    // console.log("DEBUG: current material = " + material_current);

    var span = emc_tds_to_span(tds_current);
    if (! span.hasClass("green")) {
        // console.log(material_current, 'span is not green');
        return;
    }

    var tr_next = emc_tr_next_wrap(tr_current);

    var tds_next = tr_next.find('td');

    var material_next = emc_tds_to_material(tds_next);
    console.log("Clicking EMC " + material_next);

    var input_next = emc_tds_to_input(tds_next);
    input_next.click();
}

function choose_and_perform_action(
    ok_normal_requested,
    ok_UNrequested_byType,
    clack_type_dyson,
    clack_type_gain,
    clack_type_storage,
    substances_that_need_bumping,
    quantities,
    all_click_classes
) {
    "use strict";

    var clack;
    var desired;

    if (TEST) { console.log('TEST: ok_normal_requested=', ok_normal_requested); }
    if (ok_normal_requested.length) {
        clack = choose_best_requested(ok_normal_requested);

        perform_click(clack, all_click_classes);

        return;
    }

    const [clackC, desiredC] = choose_best_dyson_and_desired(clack_type_dyson);
    if (TEST) { console.log('TEST: [clackC, desiredC]=', [clackC, desiredC]); }
    if (clackC) {
        // console.log("DEBUG: performing auto_request");
        perform_auto_request(clackC, desiredC, all_click_classes);
        return;
    }

    if (TEST) { console.log('TEST: clack_type_storage=', clack_type_storage); }
    if (clack_type_storage.length) {
        var possibles = clack_type_storage.filter(function(clack) {
            if (clack.desired) {
                // desired is already set: ignore
                return false;
            }
            var substance = clack.pane_title;
            var bump_this_substance = substances_that_need_bumping.hasOwnProperty(substance);
            if (! bump_this_substance) {
                // no need to bump
                return false;
            }
            return true;
        });

        if (possibles.length) {
            clack = choose_random(possibles);
            var substance = clack.pane_title;
            desired = substances_that_need_bumping[substance];
            perform_auto_request(clack, desired, all_click_classes);
            return;
        }
    }

    var group;

    group = ok_UNrequested_byType.science || [];
    if (TEST) { console.log('TEST: ok_UNrequested_byType.science=', group); }
    if (group.length) {
        clack = choose_random(group);

        if (clack) {
            desired = 1;
            perform_auto_request(clack, desired, all_click_classes);
            return;
        }
    }

    group = ok_UNrequested_byType.technologies || [];
    if (TEST) { console.log('TEST: ok_UNrequested_byType.technologies=', group); }
    if (group.length) {
        clack = choose_random(group);

        if (clack) {
            desired = 1;
            perform_auto_request(clack, desired, all_click_classes);
            return;
        }
    }

    group = ok_UNrequested_byType.wonder || [];
    if (TEST) { console.log('TEST: ok_UNrequested_byType.wonder=', group); }
    if (group.length) {
        clack = choose_random(group);

        if (clack) {
            desired = 1;
            perform_auto_request(clack, desired, all_click_classes);
            return;
        }
    }

    group = ok_UNrequested_byType.rocket || [];
    if (TEST) { console.log('TEST: ok_UNrequested_byType.rocket=', group); }
    if (group.length) {
        clack = choose_random(group);

        if (clack) {
            desired = 1;
            perform_auto_request(clack, desired, all_click_classes);
            return;
        }
    }

    group = ok_UNrequested_byType.explore || [];
    if (TEST) { console.log('TEST: ok_UNrequested_byType.explore=', group); }
    if (group.length) {
        clack = choose_random(group);

        if (clack) {
            desired = 1;
            perform_auto_request(clack, desired, all_click_classes);
            return;
        }
    }

    group = ok_UNrequested_byType.research || [];
    if (TEST) { console.log('TEST: ok_UNrequested_byType.research=', group); }
    if (group.length) {
        clack = choose_random(group);

        if (clack) {
            desired = 1;
            perform_auto_request(clack, desired, all_click_classes);
            return;
        }
    }

    group = ok_UNrequested_byType.normal || [];
    if (TEST) { console.log('TEST: ok_UNrequested.normal=', group); }
    if (group.length) {
        clack = choose_best_unrequested(group);

        if (clack && auto_request) {
            desired = 1;
            perform_auto_request(clack, desired, all_click_classes);
            return;
        }
    }

    if (TEST) { console.log('TEST: clack_type_gain=', clack_type_gain); }
    if (clack_type_gain.length > 0) {
        // console.log("NO CLICK, try clicking a Gain button?");

        clack = choose_best_gain(clack_type_gain, quantities);
        if (clack && auto_gain) {
            desired = 1;
            perform_auto_request(clack, desired, all_click_classes);
            return;
        }
    }

    // console.log("NO CLICK, no fallback");

    checkAutoEmc();

    return;
}

function get_bump_reasons(clacks_by_clickable) {
    "use strict";

    var bump_max = clacks_by_clickable.bump_max || [];
    // console.warn('bump_max:', bump_max);

    var bump_max_data = bump_max.map(
        function(clack) {
            var pane_title = clack.pane_title;
            var pane_name = clack.name;
            var bump_max_items = safeEntries(clack.bump_max);
            var bump_max_arr = bump_max_items.map(function(entry) {
                const [substance, count] = entry;
                // var pane_heading = "Unknown";
                // return [substance, [pane_heading + '/' + pane_title + '/' + pane_name, count]];
                return [substance, [pane_title + '/' + pane_name, count]];
            });
            // console.log('debug: bump_max_arr', bump_max_arr);
            return bump_max_arr;
        }
    )
    .flat();

    // console.log('debug: bump_max_data', bump_max_data);

    var overflow_reasons = arraysFromEntries(bump_max_data);
    // console.log('debug: overflow_reasons', overflow_reasons);

    return overflow_reasons;
}

function get_storage_numbers(clack_by_type) {
    "use strict";
    var storage_obs = clack_by_type.storage || [];
    var storage_numbers_entries = storage_obs.map(function(clack) {
        var substance = clack.pane_title;
        var desired = clack.desired;
        return [substance, desired];
    });
    var storage_numbers = Object.fromEntries(storage_numbers_entries);
    return storage_numbers;
}

function doublings_between(from_val, to_val) {
    "use strict";
    var answer = 0;
    while (from_val < to_val) {
        from_val *= 2;
        answer += 1;
    }
    return answer;
}

function getDeficitTierClass(deficit) {
    "use strict";
    if (deficit === "INF" || deficit === Infinity || deficit === null || deficit === undefined) {
        return "deficit-tier-inf";
    }
    var sec = Number(deficit);
    if (!Number.isFinite(sec) || sec < 0) {
        return "deficit-tier-inf";
    }
    if (sec < 60)                 { return "deficit-tier-seconds"; }
    if (sec < 60 * 60)            { return "deficit-tier-minutes"; }
    if (sec < 60 * 60 * 24)       { return "deficit-tier-hours";   }
    if (sec < 60 * 60 * 24 * 7)   { return "deficit-tier-days";    }
    if (sec < 60 * 60 * 24 * 365) { return "deficit-tier-weeks";   }
    return "deficit-tier-years";
}

function colorize_left_bar(quantities, overflow_reasons, storage_numbers, deficits_ob) {
    "use strict";

    var all_bump_classes = [
        "substance-item",
        "substance-bump",
        "bump-my-max",
        "already-bumped"
    ];

    var all_tier_classes = [
        "deficit-tier-seconds",
        "deficit-tier-minutes",
        "deficit-tier-hours",
        "deficit-tier-days",
        "deficit-tier-weeks",
        "deficit-tier-years",
        "deficit-tier-inf"
    ];

    var substances_that_need_bumping = {};
    // Extract the times dictionary safely
    var deficit_times = (deficits_ob && deficits_ob.times) ? deficits_ob.times : {};

    safeEntries(quantities).forEach(function(quant) {
        const [substance, leftbar_tab] = quant;

        if (leftbar_tab.pane !== "Resources") {
            // console.warn('debug: overflow SKIP substance', substance);
            return;
        }
        // console.warn('debug: overflow substance', substance);
        // console.log('debug: overflow leftbar_tab', leftbar_tab);

        var overflow_reasons_arr = overflow_reasons[substance] || [];
        // var overflow_reasons_arr = overflow_reasons ? (overflow_reasons[substance] || []) : [];
        // console.log('debug: overflow overflow_reasons_arr', overflow_reasons_arr);

        var max_multiplier = 0;

        var reason_arr = overflow_reasons_arr.map(function(item) {
            const [reason, count] = item;
            var max = leftbar_tab.max;
            if (!max) { return "[no max]"; }
            max = to_number(max);
            var multiplier = doublings_between(max, count);
            max_multiplier = Math.max(multiplier, max_multiplier);
            return reason + ": " + from_number(count) + " (" + multiplier + " x)";
        });
        // console.log('debug: overflow reason_arr', reason_arr);

        var tr = $('#' + leftbar_tab.tr_id);
        var targetImg = tr.find('img');

        // 1. Handle Image Bump Classes (Outline)
        var bump_classes = ['substance-item'];
        if (reason_arr.length) {
            bump_classes.push('substance-bump');
            if (storage_numbers[substance]) {
                bump_classes.push('already-bumped');
            } else {
                substances_that_need_bumping[substance] = max_multiplier;
                bump_classes.push('bump-my-max');
            }
        }
        add_classes_remove_others(targetImg, bump_classes, all_bump_classes, 'bump class');

        // 2. Handle TR Time-to-Produce Tier Classes (4px Dashed Border)
        var tier_classes = [];
        var seconds = deficit_times[substance];

        if (seconds !== null && seconds !== undefined) {
            var tierClass = getDeficitTierClass(seconds);
            tier_classes.push(tierClass);
        }
        add_classes_remove_others(tr, tier_classes, all_tier_classes, 'tier class');

        // 3. Build Unified Tooltip Array for set_ob_title_by_array
        var tooltip_lines = [];
        if (reason_arr.length) {
            tooltip_lines.push("Bump Info:");
            // Push each reason on its own line
            reason_arr.forEach(function(reasonLine) {
                tooltip_lines.push("  " + reasonLine);
            });
        }

        if (seconds !== null && seconds !== undefined) {
            if (tooltip_lines.length > 0) {
                tooltip_lines.push(""); // blank spacer line
            }
            var humanTime = (seconds === Infinity || seconds === "INF" || isNaN(seconds)) ? "INF" : toHHMMSS(seconds);
            tooltip_lines.push("Time until OK: " + humanTime);
        }
        // console.log('debug: overflow overflow_class', overflow_class);

        // Apply via your array-based title helper
        if (tooltip_lines.length > 0) {
            set_ob_title_by_array(tr, tooltip_lines);
        } else {
            tr.removeAttr('title');
        }
    });

    return substances_that_need_bumping;
}

function calculateRequestedSubstanceDeficits(allClacks, quantities) {
    "use strict";

    var deficits_ob = {
        requested: {},      // list of requested clack names, with counts
        budget: {},         // total costs of requested items, with quantities
        deficits: {},       // total cost minus quantity available
        times: {},          // deficits as seconds of production
        rate_deficits: {}   // total net rate shortage per substance
    };


    // 1. Accumulate total demand across requested items
    allClacks.forEach(function(clack) {
        if (!clack.click_requested) {
            return;
        }

        var targetCount = clack.desired || 0;
        if (targetCount <= 0) {
            return;
        }
        // if (TEST) { console.warn('clack:', clack); }
        var clackName = clack.pane_title + ':' + clack.clean_name;
        deficits_ob.requested[clackName] = targetCount;

        var requirements = clack.cost;
        if (TEST) { console.warn('clack:', clackName, 'requirements:', requirements); }

        safeEntries(requirements).forEach(function(entry) {
            const [substance, baseCost] = entry;
            var itemTotal = baseCost * targetCount;   // Base scale (ignoring incremental increase for a moment)

            if (!deficits_ob.budget[substance]) {
                deficits_ob.budget[substance] = 0;
            }
            deficits_ob.budget[substance] += itemTotal;
        });
    });

    // 2. Compute deficits and time to produce
    safeEntries(deficits_ob.budget).forEach(function(entry) {
        const [substance, requiredAmount] = entry;
        var q = quantities[substance];
        var currentStock = (q && typeof q.count === "number") ? q.count : 0;
        var rate = (q && typeof q.rate === "number") ? q.rate : 0;
        var deficit = requiredAmount - currentStock;

        if (deficit > 0) {
            deficits_ob.deficits[substance] = deficit;

            // Calculate seconds of production required
            if (rate <= 0) {
                deficits_ob.times[substance] = "INF";
            } else {
                deficits_ob.times[substance] = deficit / rate;
            }
        }
    });

    return deficits_ob;
}

function tick() {
    "use strict";
    // console.log("tick", tick_id);

    var tabs_available = get_tabs_available();
    // console.log("tabs_available:", tabs_available);

    var quantities = get_quantities(tabs_available);
    if (TEST) { console.log("quantities:", quantities); }

    check_energy_levels(quantities);

    var clacks_ob = get_all_clacks(tabs_available, quantities);
    var all_clacks_list = Object.values(clacks_ob).flat();
    var clacks_by_clickable = filter_clacks_by(all_clacks_list, "clickable");
    if (TEST) { console.log('clacks_by_clickable:', clacks_by_clickable); }

    var deficits_ob = calculateRequestedSubstanceDeficits(all_clacks_list, quantities);
    if (TEST) { console.warn('[***NEW***] deficits:', deficits_ob); }

    var class_groups = {
        // 1. States based on whether the clack can be afforded / clicked right now
        clickable: [
            "bump_max",
            "high_cost",
            "high_rate",
            "unknown",
            "no_button",
            "OK",
            "CLICK_ERROR"
        ],
        // 2. States based on whether it is requested / being acted on
        request: [
            "requested",
            "unrequested",
            "clicking",
            "auto_request",
            "REQUEST_ERROR"
        ],
        // 3. States based on the flavor/type of the Clack
        type: [
            "normal",
            "gain",
            "storage",
            "dyson",
            "science",
            "technologies",
            "wonder",
            "rocket",
            "explore",
            "research",
            "TYPE_ERROR"
        ]
    };

    // Single pass to colorize clickability, requests, and types all at once
    colorize_all_clacks(all_clacks_list, class_groups);

    var clack_by_type = filter_clacks_by(all_clacks_list, "type");
    var clack_by_requested = filter_clacks_by(clacks_by_clickable.OK, "click_requested");
    if (TEST) { console.log('clack_by_requested:', clack_by_requested); }

    var ok_requested   = clack_by_requested[1] || [];
    var ok_UNrequested = clack_by_requested[0] || [];

    var clack_type_gain    = clack_by_type.gain    || [];
    var clack_type_storage = clack_by_type.storage || [];
    var clack_type_dyson   = clack_by_type.dyson   || [];

    // var ok_normal_requested = filter_field_equal(ok_requested, "type", "normal");
    var ok_UNrequested_byType = filter_clacks_by(ok_UNrequested, "type");

    var overflow_reasons = get_bump_reasons(clacks_by_clickable);
    var storage_numbers = get_storage_numbers(clack_by_type);
    var substances_that_need_bumping = colorize_left_bar(
        quantities,
        overflow_reasons,
        storage_numbers,
        deficits_ob
    );

    choose_and_perform_action(
        ok_requested,
        ok_UNrequested_byType,
        clack_type_dyson,
        clack_type_gain,
        clack_type_storage,
        substances_that_need_bumping,
        quantities,
        class_groups.request // Pass request group down if action functions need it
    );

    if (TEST) {
        safeEntries(clacks_by_clickable).forEach(function([clacks_label, clacks_list]) {
            // also should check by cost:

            var check_by_make = filter_clacks_by(clacks_list, "make");
            var check_by_need = filter_clacks_by(clacks_list, "need");
            var fail_make = check_by_make["Make not found"];
            var fail_need = check_by_need["Need not found"];
            if (fail_make !== undefined) { console.error(clacks_label, 'fail_make:', fail_make); }
            if (fail_need !== undefined) { console.error(clacks_label, 'fail_need:', fail_need); }

            var clack_by_make = filter_clacks_by(clacks_list, "make_item");
            // console.log(clacks_label, 'by_make_item:', clack_by_make);
            var fail_make_item = clack_by_make["ERROR: make.length > 1"];
            if (fail_make_item !== undefined) { console.error(clacks_label, 'fail make_item:', fail_make_item); }

        });

        var clack_by_cost = filter_clacks_by(all_clacks_list, "cost");
        var clack_by_make = filter_clacks_by(all_clacks_list, "make");
        var clack_by_need = filter_clacks_by(all_clacks_list, "need");
        var fail_cost = clack_by_cost["Cost not found"] || [];
        var fail_make = clack_by_make["Make not found"] || [];
        var fail_need = clack_by_need["Need not found"] || [];
        // if (fail_cost !== undefined) { console.error('ALL', 'fail_cost:', fail_cost); }
        // if (fail_make !== undefined) { console.error('ALL', 'fail_make:', fail_make); }
        // if (fail_need !== undefined) { console.error('ALL', 'fail_need:', fail_need); }
        console.log('clack_by_type:', clack_by_type);

        var clack_by_make_item = filter_clacks_by(all_clacks_list, "make_item");
        // console.log(clacks_label, 'clack_by_make_item:', clack_by_make_item);
        var fail_make_item = clack_by_make_item["ERROR: make.length > 1"] || [];
        // if (fail_make_item !== undefined) { console.error('ALL', 'fail make_item:', fail_make_item); }

        var all_problems = [].concat(
            fail_cost,
            fail_make,
            fail_need,
            fail_make_item,
            []  // last: no comma
        );
        if (all_problems.length > 0) { console.error('ALL', 'all_problems:', all_problems); }
        var all_details_entries = all_problems.map(function(ob) {
            var name = ob.name;
            var details = ob.details;
            return [name, details];
        });
        var all_details = Object.fromEntries(all_details_entries);
        if (all_problems.length > 0) { console.warn('ALL', 'all_details:', all_details); }
    }

    return;
}

// stop is way higher, so it can be called from error traps
function tick_start() {
    "use strict";
    var tick_milliseconds = tick_seconds * 1000;
    if (tick_id) {
        tick_stop();
    }
    // not dying, just restarting:
    dying = false;
    tick_id = setInterval(tick, tick_milliseconds);
    console.warn("tick start", tick_id);
}

if (DEBUG_tick) {
    tick_stop();
    tick();
} else {
    tick_start();
}

function test() {
    "use strict";

    TEST = true;
    // console.warn('test(): setting TEST to', TEST);

    tick();

    TEST = false;
    // console.warn('test(): setting TEST to', TEST);

    return;
}

function x_CONSUME() {
    "use strict";
    x_CONSUME();
    test();
    ratchet(27);
}
