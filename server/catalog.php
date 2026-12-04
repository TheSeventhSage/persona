<?php
declare(strict_types=1);

function catalog_areas(): array {
    return [
        'mind'        => ['label' => 'Mind',                'icon' => '🧠'],
        'skill'       => ['label' => 'Skill and Career',    'icon' => '💼'],
        'body'        => ['label' => 'Body',                'icon' => '💪'],
        'discipline'  => ['label' => 'Discipline',          'icon' => '🎯'],
        'money'       => ['label' => 'Money',               'icon' => '💰'],
        'character'   => ['label' => 'Character and People','icon' => '🤝'],
    ];
}

function catalog_milestones(): array {
    return [
        'reading' => [
            'title'         => 'Read every day',
            'area'          => 'mind',
            'type'          => 'quantity',
            'target'        => 20,
            'unit'          => 'pages',
            'proof_type'    => 'Pages read and one action point',
            'detail_fields' => [
                ['key' => 'book',       'label' => 'Book title',  'required' => true],
                ['key' => 'page_from',  'label' => 'From page',   'required' => true],
                ['key' => 'page_to',    'label' => 'To page',     'required' => true],
                ['key' => 'action',     'label' => 'One action point from today\'s reading', 'required' => true],
            ],
            'min_target'    => 5,
            'min_unit'      => 'pages',
        ],
        'journaling' => [
            'title'         => 'Write in my journal',
            'area'          => 'mind',
            'type'          => 'linecount',
            'target'        => 10,
            'unit'          => 'lines',
            'proof_type'    => 'Journal entry text',
            'detail_fields' => [
                ['key' => 'entry', 'label' => 'What you wrote (10+ lines)', 'required' => true],
            ],
            'min_target'    => 3,
            'min_unit'      => 'lines',
        ],
        'deep_work' => [
            'title'         => 'Deep work session',
            'area'          => 'skill',
            'type'          => 'time',
            'target'        => 90,
            'unit'          => 'minutes',
            'proof_type'    => 'Focus timer session',
            'detail_fields' => [],
            'min_target'    => 30,
            'min_unit'      => 'minutes',
        ],
        'coding' => [
            'title'         => 'Code or build something',
            'area'          => 'skill',
            'type'          => 'time',
            'target'        => 60,
            'unit'          => 'minutes',
            'proof_type'    => 'What you built or learned, with a commit or screenshot description',
            'detail_fields' => [
                ['key' => 'what',    'label' => 'What did you work on?',     'required' => true],
                ['key' => 'output',  'label' => 'What is the output or result?', 'required' => true],
            ],
            'min_target'    => 20,
            'min_unit'      => 'minutes',
        ],
        'exercise' => [
            'title'         => 'Exercise',
            'area'          => 'body',
            'type'          => 'time',
            'target'        => 30,
            'unit'          => 'minutes',
            'proof_type'    => 'Activity and duration',
            'detail_fields' => [
                ['key' => 'activity', 'label' => 'What activity?',   'required' => true],
                ['key' => 'notes',    'label' => 'Any notes (optional)', 'required' => false],
            ],
            'min_target'    => 10,
            'min_unit'      => 'minutes',
        ],
        'no_junk_food' => [
            'title'         => 'No junk food today',
            'area'          => 'body',
            'type'          => 'yesno',
            'target'        => 1,
            'unit'          => 'day',
            'proof_type'    => 'What you ate instead',
            'detail_fields' => [
                ['key' => 'ate', 'label' => 'What did you eat today?', 'required' => true],
            ],
            'min_target'    => 1,
            'min_unit'      => 'day',
        ],
        'early_wake' => [
            'title'         => 'Wake up on time',
            'area'          => 'discipline',
            'type'          => 'yesno',
            'target'        => 1,
            'unit'          => 'day',
            'proof_type'    => 'Wake time',
            'detail_fields' => [
                ['key' => 'time', 'label' => 'What time did you wake up?', 'required' => true],
            ],
            'min_target'    => 1,
            'min_unit'      => 'day',
        ],
        'no_social_media' => [
            'title'         => 'No mindless social media',
            'area'          => 'discipline',
            'type'          => 'time',
            'target'        => 0,
            'unit'          => 'minutes',
            'proof_type'    => 'What you did with the time instead',
            'detail_fields' => [
                ['key' => 'instead', 'label' => 'What did you do with the saved time?', 'required' => true],
            ],
            'min_target'    => 0,
            'min_unit'      => 'minutes',
        ],
        'budget_track' => [
            'title'         => 'Track my spending',
            'area'          => 'money',
            'type'          => 'yesno',
            'target'        => 1,
            'unit'          => 'day',
            'proof_type'    => 'Total spent today',
            'detail_fields' => [
                ['key' => 'amount',   'label' => 'Total spent today (number only)', 'required' => true],
                ['key' => 'category', 'label' => 'Biggest category',               'required' => true],
            ],
            'min_target'    => 1,
            'min_unit'      => 'day',
        ],
        'save' => [
            'title'         => 'Set aside savings',
            'area'          => 'money',
            'type'          => 'quantity',
            'target'        => 500,
            'unit'          => 'NGN',
            'proof_type'    => 'Amount saved and destination account or jar',
            'detail_fields' => [
                ['key' => 'amount',      'label' => 'Amount saved (NGN)', 'required' => true],
                ['key' => 'destination', 'label' => 'Where?',             'required' => true],
            ],
            'min_target'    => 100,
            'min_unit'      => 'NGN',
        ],
        'kind_act' => [
            'title'         => 'One act of kindness or connection',
            'area'          => 'character',
            'type'          => 'yesno',
            'target'        => 1,
            'unit'          => 'day',
            'proof_type'    => 'Who and what',
            'detail_fields' => [
                ['key' => 'who',  'label' => 'Who?',  'required' => true],
                ['key' => 'what', 'label' => 'What?', 'required' => true],
            ],
            'min_target'    => 1,
            'min_unit'      => 'day',
        ],
        'gratitude' => [
            'title'         => 'Write three things I am grateful for',
            'area'          => 'character',
            'type'          => 'quantity',
            'target'        => 3,
            'unit'          => 'things',
            'proof_type'    => 'Three specific things, not generic',
            'detail_fields' => [
                ['key' => 'one',   'label' => 'First thing',  'required' => true],
                ['key' => 'two',   'label' => 'Second thing', 'required' => true],
                ['key' => 'three', 'label' => 'Third thing',  'required' => true],
            ],
            'min_target'    => 1,
            'min_unit'      => 'things',
        ],
    ];
}

function catalog_triggers(): array {
    return [
        'late_night'   => 'Late nights',
        'social_event' => 'Social events or outings',
        'stress'       => 'High stress or pressure',
        'tiredness'    => 'Feeling tired or drained',
        'weekend'      => 'Weekends',
        'monday'       => 'Mondays or start of week',
        'bad_news'     => 'Bad news or disappointment',
        'travel'       => 'Travelling or away from home',
        'visitors'     => 'Visitors or family obligations',
        'screen'       => 'Too much screen time earlier',
        'boredom'      => 'Boredom or low motivation',
        'hunger'       => 'Hunger or skipped meals',
        'illness'      => 'Feeling unwell',
    ];
}
