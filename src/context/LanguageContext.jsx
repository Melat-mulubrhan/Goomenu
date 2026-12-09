 import { useState, useEffect } from 'react';
 import LanguageContext from './LanguageContextState';

const translations = {
  en: {
        add_staff_member: 'Add Staff Member',
    role_placeholder: 'Role * (e.g. Waiter, Cashier, Chef)',
    monthly_salary_30_days: 'Monthly Salary (30 days)',
    pin_optional: 'PIN (4 digits - optional)',
    how_it_works: 'How it works',
    pay_formula_note: 'Pay = Daily Rate × Days Present (based on check-ins)',
    
            
    calculating: 'Calculating...',
    
    
    simple_payment_title: 'Simple Payment',
    pay_equals: 'Pay',
    only_days_worked: 'Only days worked are counted. No pay for absent days.',
    
    
    
    
    
    
    
    
    
    no_staff_found: 'No staff found',
    add_staff_and_calculate: 'Add staff members and calculate payroll',
    unknown_staff: 'Unknown Staff',
    unknown_role: 'Unknown Role',
    attendance_details: 'Attendance Details',
    checkin_records: 'Check-in Records',
    days: 'days',
    // Staff
    
    
    
    
    
    
    
    
    
    
    
    
    
    total_label: 'Total',
    
    
    
    
    
    
    
    
    
    waiter_report: 'Waiter Report',
    
    
    
    
    
    // Menu
    
    
    
    
    
    
    
    
    menu_items_count: 'items',

    // Kitchen
    
    

    // Restaurant badge
    
    restaurant_badge: 'Restaurant',

    // Tables
    tables_title: 'Tables',
    add_table: 'Add Table',
    capacity: 'Capacity',
    
    
    
    table_number: 'Table Number',
    call_waiter: 'Call Waiter',

    // Customers
    customers_title: 'Customers',
    
    
    avg: 'Avg',

    // Marketing
    marketing_title: 'Marketing Campaigns',
    create_campaign: 'Create Campaign',
    campaign_name: 'Campaign Name',
    discount: 'Discount',
    start_date: 'Start Date',
    end_date: 'End Date',
    
    
    pause: 'Pause',
    activate: 'Activate',

    // Analytics
    analytics_title: 'Analytics Dashboard',
    total_revenue: 'Total Revenue',
    top_selling: 'Top Selling Items',
    no_data_available: 'No data available yet.',

    // Inventory
    inventory_title: 'Inventory',
    add_inventory_item: 'Add Inventory Item',
    
    unit: 'Unit',
    threshold: 'Threshold',
    in_stock: 'In Stock',
    reorder: 'Reorder',
    no_inventory: 'No inventory items',

    // Finance
    finance_title: 'Finance Overview',
    revenue: 'Revenue',
    profit: 'Profit',
    expenses: 'Expenses',
    tax: 'Tax',
    refunds: 'Refunds',
    pending_orders_count: 'Pending Orders',

    // Feedback
    feedback_title: 'Customer Feedback',
    loading_reviews: 'Loading reviews...',
    no_feedback: 'No feedback yet',
    real_reviews_will_appear: 'Real reviews will appear here',
    
    review_deleted: 'Review deleted',

    // QR Management
    qr_management_title: 'QR Management',
    entrance_qr: 'Entrance QR',
    waiter_qr: 'Waiter QR',
    print_all_qr: 'Print All QR',
    entrance_qr_code: 'Entrance QR Code',
    waiter_qr_code: 'Waiter QR Code',
    link: 'Link',
    copy_link: 'Copy Link',
    
    
    qr_code: 'QR Code',
    link_copied: 'Link copied!',
    peak_hour: 'Peak Hour',
    most_orders: 'Most Orders',
    // Attendance
    attendance_title: 'Attendance',
    active_checkins: 'active',
    no_active_checkins: 'No active check-ins',
    staff_checkins_appear: 'Staff check-ins will appear here',
    photo_captured: 'Photo captured',
    check_in: 'Check-in',
    open_checkin: 'Open Check-in',
    just_now: 'Just now',
    staff_photo: 'Staff Photo',

    // Shift Settings
    shift_settings_title: 'Shift Settings',
    morning_start: 'Morning Start',
    morning_end: 'Morning End',
    night_start: 'Night Start',
    night_end: 'Night End',
    edit_shifts: 'Edit Shifts',
    

    // Payroll
    payroll_title: 'Payroll',
    est_weekly_cost: 'Est. Weekly Cost',

    // Waiter Calls
    waiter_calls_title: 'Waiter Calls',
    no_active_calls: 'No active calls',
    waiting: 'Waiting',
    call_from_table: 'Call from Table',
    call_accepted: 'Call accepted',
    accept: 'Accept',
    
    
    
    customer_needs_assistance: 'Customer needs assistance',
        staff_title: 'Staff',
    add_staff: 'Add Staff',
    
    
    
    
    role_header: 'ROLE',
    
    
    status_header: 'STATUS',
    actions_header: 'ACTIONS',
    
    
    total_staff_label: 'Total',
    present_label: 'Present',
    absent_label: 'Absent',
    staff_daily_note: 'Daily Rate × Days Present = Pay',
        // ===== DASHBOARD/MENU EXTRA (EN) =====
    
    
    
    
    
    
    
    live_to_customer_menu: 'live_to_customer_menu',
    search_menu_items: 'search_menu_items',
    item_name: 'ITEM',
    actions_col: 'ACTIONS',
    // ===== SIDEBAR =====
        reloaded_staff: 'Reloaded',
    loaded_staff: 'Loaded',
    staff_members: 'staff members',
    no_staff_found_localStorage: 'No staff found in localStorage.',
    force_load_staff: 'Force Load Staff',
    already_have_staff: 'You already have',
    added_sample_staff: 'Added',
    sample_staff_members: 'sample staff members',
    confirm_delete_all_staff: '⚠️ Delete ALL staff members? This cannot be undone!',
    all_staff_deleted: 'All staff deleted',
    delete_all_staff: 'Delete All Staff',
    add_sample_staff: 'Add Sample Staff',
    mark_absent: 'Absent',
    mark_present: 'Present',
    no_staff_yet: 'No staff members yet',
    edit_staff: 'Edit Staff',
    
    
    
    monthly: 'Monthly',
    name: 'Name',
    
    
    
    
    
    dashboard: 'Dashboard',
    orders: 'Orders',
    menu_management: 'Menu Management',
    menu_generator: 'Menu Generator',
    kitchen: 'Kitchen',
    tables: 'Tables',
    staff: 'Staff & Payroll',
    customers: 'Customers',
    marketing: 'Marketing',
    analytics: 'Analytics',
    inventory: 'Inventory',
    finance: 'Finance',
    customer_feedback: 'Customer Feedback',
    qr_management: 'QR Management',
    attendance: 'Attendance',
    shift_settings: 'Shift Settings',
    payroll: 'Payroll',
    waiter_calls: 'Waiter Calls',
    help_center: 'Help Center',
    settings: 'Settings',
    logout: 'Logout',

    // ===== DASHBOARD =====
    today_revenue: "Today's Revenue",
    today_orders: 'Today Orders',
    
    busy_tables: 'Busy Tables',
    weekly_revenue_trends: 'Weekly Revenue Trends',
    sales_by_category: 'Sales by Category',
    busiest_times: 'Busiest Times',
    top_selling_items: 'Top Selling Items',
    performance_overview: 'Performance Overview',
    restaurant_dashboard: 'Restaurant Dashboard',

    // ===== HELP CENTER / AI =====
    help_center_description: 'Quick answers to common restaurant business questions',
    common_questions: 'Common Questions',
    search_questions: 'Search questions...',
    
    ask_question: 'Ask a question...',
    no_response: 'No response available for this category.',
    ai_ready: "I'm here to help you run your restaurant better! 🚀",
    
    table_number_prefix: 'Table',
    rating_label: 'Rating',
    stars: 'stars',
    from: 'from',
    
    // ===== GENERAL =====
    
    
    
    
    error: 'Error',
    success: 'Success',
    warning: 'Warning',
    info: 'Info',
    yes: 'Yes',
    no: 'No',
    ok: 'OK',
    done: 'Done',
    back: 'Back',
    next_text: 'Next',
    finish: 'Finish',
    confirm: 'Confirm',
    retry: 'Retry',
    general: 'General',
    // ===== SETTINGS / PROFILE (EN) =====
    profile: 'Profile',
    security: 'Security',
    business: 'Business',
    profile_information: 'Profile Information',
    full_name: 'Full Name',
    email_address: 'Email Address',
    phone_number: 'Phone Number',
    
    upload: 'Upload',
    remove: 'Remove',
    reset: 'Reset',
    save_profile: 'Save Profile',
    super_admin: 'Super Admin',
    upload_photo: 'Upload Photo',
    photo_upload_info: 'Click camera icon or Upload button (PNG, JPG, max 5MB)',
    enter_full_name: 'Enter your full name',
    enter_email_address: 'Enter your email address',
    enter_phone_number: 'Enter your phone number',

    business_financial_settings: 'Business Financial Settings',
    business_settings_description: 'Set your own rates for accurate profit and tax calculation',
    profit_margin_label: 'Profit Margin (%)',
    tax_rate_label: 'Tax Rate (%)',
    expense_rate_label: 'Expense Rate (%)',
    refund_rate_label: 'Refund Rate (%)',
    save_settings: 'Save Settings',
    current_settings_label: 'Current Settings:',
    example_calculation: 'Example with ETB 1000 revenue:',
    reset_to_defaults: 'Reset to Defaults',
    current: 'Current',

    change_password: 'Change Password',
    current_password: 'Current Password',
    new_password: 'New Password',
    confirm_password: 'Confirm Password',
    update_password: 'Update Password',
    weak: 'Weak',
    fair: 'Fair',
    good: 'Good',
    strong: 'Strong',
    two_factor_authentication: 'Two-Factor Authentication',
    six_digit_code: '6-digit code',
    enable_2fa: 'Enable 2FA',
    enabled: '✅ Enabled',
    disable_2fa_confirm: '⚠️ Disable Two-Factor Authentication?',
    verify: 'Verify',
    resend_code: 'Resend Code',
    invalid_code: '❌ Invalid 6-digit code. Please try again.',
    pin_security: 'PIN Security',
    current_pin: 'Current PIN',
    new_pin: 'New PIN',
    confirm_pin: 'Confirm PIN',
    update_pin: 'Update PIN',
    set_pin: 'Set PIN',
    security_tips: 'Security Tips',
    tip_8_characters: 'Use at least 8 characters',
    tip_uppercase_lowercase: 'Include uppercase and lowercase letters',
    tip_numbers_special: 'Add numbers and special characters',
    tip_avoid_common: 'Do not use common passwords',
    confirm_delete_review: 'Are you sure you want to delete the review from',
    review_from: 'Review from',
    deleted: 'deleted',
    confirm_clear_all_reviews: 'Are you sure you want to delete ALL customer reviews?',
    all_reviews_cleared: 'All reviews cleared',
    clear_all: 'Clear All',
    total_orders: 'Total Orders',
    avg_rating: 'Avg Rating',
    waiter_reports: 'Waiter Reports',
    load_orders: 'Load Orders',
    reviews: 'Reviews',
    no_customer_reviews_yet: 'No customer reviews yet',
    anonymous: 'Anonymous',
    na: 'N/A',
    delete_review: 'Delete this review',
    
    edit_settings: 'Edit Settings',
    restaurant_name: 'Restaurant Name',
    owner: 'Owner',
    phone: 'Phone',
    email: 'Email',
    address: 'Address',
    last_updated: 'Last updated',
    click_to_change_photo: 'Click to change photo',
    dark_mode: '🌙 Dark Mode',
    light_mode: '☀️ Light Mode',
    fullscreen: 'Fullscreen',
    exit_fullscreen: 'Exit Fullscreen',
    all_systems_operational: 'All systems operational',
    rate_us: 'Rate Us',
    how_was_your_experience: 'How was your experience?',
    share_your_experience_optional: 'Share your experience (optional)',
    sending: 'Sending...',
    send: 'Send',
    poor: 'Poor',
    very_good: 'Very Good',
    excellent: 'Excellent!',
    show_revenue_report: 'Show Revenue Report',
    
    save_changes: 'Save Changes',
    
    loading: 'Loading',
    
    
    add: 'Add',
    create: 'Create',
    update: 'Update',
    search: 'Search',
    filter: 'Filter',
    export: 'Export',
    
    close: 'Close',
    open: 'Open',
    active: 'Active',
    paused: 'Paused',
    pending: 'Pending',
    assigned: 'Assigned',
    completed: 'Completed',
    available: 'Available',
    occupied: 'Occupied',
    reserved: 'Reserved',
    // ===== NOVA GUIDE =====
    nova_guide: 'Nova Guide',
    nova_guide_full_title: 'Your complete restaurant management course',
    nova_guide_sections_count: 'Sections',
    nova_guide_powered: 'Powered by Nova',
    nova_guide_start: 'Start Reading',
    nova_guide_read_now: 'Read Now',
    nova_guide_chapters_count: 'chapters',
    nova_guide_learn_pace: 'Learn at your own pace',
    nova_guide_back_library: 'Back to Library',
    nova_guide_page: 'Page',
    nova_guide_of: 'of',
    nova_guide_previous: 'Previous',
    nova_guide_next: 'Next',
    nova_guide_finish: 'Finish',
    nova_guide_close: 'Close',
    nova_guide_nova_says: 'Nova says:',
    nova_guide_based_on_data: 'Based on your data, start with',
    nova_guide_insight: "Nova's Insight",
    nova_guide_restaurant_mgmt_course: 'Restaurant Management Course',
    nova_chapter: 'Chapter',
    nova_of: 'of',

    // ===== NOVA SECTION TITLES =====
    nova_fundamentals_title: 'Fundamentals',
    nova_fundamentals_subtitle: 'Restaurant Basics',
    nova_fundamentals_desc: 'Start here — everything you need to know about running a restaurant.',

    nova_rev_title: 'Revenue & Sales',
    nova_rev_subtitle: 'Revenue Growth',
    nova_rev_desc: 'Learn how to make more money through pricing, upsells, and smarter operations.',

    nova_sales_title: 'Sales Mastery',
    nova_sales_subtitle: 'Selling Smarter',
    nova_sales_desc: 'Turn more visitors into buyers and increase every order.',

    nova_menu_eng_title: 'Menu Engineering',
    nova_menu_eng_subtitle: 'Menu Science',
    nova_menu_eng_desc: 'Design a menu that maximizes sales, profit, and customer satisfaction.',

    nova_smart_pricing_title: 'Smart Pricing',
    nova_smart_pricing_subtitle: 'Pricing Strategy',
    nova_smart_pricing_desc: 'Price for profit without losing customers.',

    // ===== FUNDAMENTALS PAGES =====
    nova_fund_p1_title: 'What Is Restaurant Management?',
    nova_fund_p1_lesson_title: 'The Big Picture',
    nova_fund_p1_lesson: 'Restaurant management is the art of running every part of your restaurant — food, people, money, and customers — so the business grows and stays profitable.',
    nova_fund_p1_mistake: 'Many owners focus only on food quality and ignore the numbers. Food matters, but without tracking revenue, costs, and customers, you cannot grow.',
    nova_fund_p1_action: "Review your dashboard every morning. Spend 5 minutes checking yesterday's revenue, orders, and top items.",
    nova_fund_p1_insight: 'Your restaurant earned ETB {week} this week across {orders} orders. That is a solid foundation to build on.',

    nova_fund_p2_title: 'Revenue vs Profit',
    nova_fund_p2_lesson_title: 'They Are Not the Same',
    nova_fund_p2_lesson: 'Revenue is all the money coming in. Profit is what is left after paying for food, staff, rent, and everything else.',
    nova_fund_p2_mistake: 'Celebrating high revenue while losing money. A restaurant can make ETB 1,000,000 and still go bankrupt.',
    nova_fund_p2_action: 'Track both numbers separately. Profit is the one that keeps you open.',

    nova_fund_p3_title: 'Your Menu Is Your Engine',
    nova_fund_p3_lesson_title: 'Menu Drives Everything',
    nova_fund_p3_lesson: 'Your menu determines what you buy, how you staff, and how much you earn. It is the single most important business decision.',
    nova_fund_p3_insight: 'You currently have {count} items on your menu. Not all of them are profitable — some may be costing you money.',

    nova_fund_p4_title: 'Understanding Your Customers',
    nova_fund_p4_lesson_title: 'Who Eats Here?',
    nova_fund_p4_lesson: 'Know who your customers are — students, families, workers, tourists. Different customers want different things.',
    nova_fund_p4_example: 'If most customers are students, price for value. If most are families, offer group meals. If tourists, highlight local dishes.',

    nova_fund_p5_title: 'Your Team Matters',
    nova_fund_p5_lesson_title: 'Staff Make or Break You',
    nova_fund_p5_lesson: 'Great staff create great experiences. Poor staff destroy them. Hiring, training, and keeping good people is your most important investment.',
    nova_fund_p5_insight: 'You have {count} team members. Each one directly affects your customer experience.',

    nova_fund_p6_title: 'Inventory Is Money',
    nova_fund_p6_lesson_title: 'Every Item Has Value',
    nova_fund_p6_lesson: 'Inventory sitting on shelves is money not working. Too much = cash tied up. Too little = lost sales.',
    nova_fund_p6_insight: 'You track {count} inventory items. {low} of them are below their threshold — reorder soon.',

    nova_fund_p7_title: 'Time Is Money',
    nova_fund_p7_lesson_title: 'Peak Hours',
    nova_fund_p7_lesson: 'Every restaurant has busy and slow hours. Understanding yours lets you staff correctly and run promotions at the right time.',
    nova_fund_p7_insight: 'Your busiest hour is {hour}. Make sure you have your fastest staff on during this time.',

    nova_fund_p8_title: 'Customer Reviews',
    nova_fund_p8_lesson_title: 'Reputation Drives Growth',
    nova_fund_p8_lesson: 'One bad review can cost you 30 customers. One great review can bring 50 new ones. Every review matters.',
    nova_fund_p8_insight: 'Your current average rating is {rating}. Aim to push it higher every month.',

    nova_fund_p9_title: 'Getting Started',
    nova_fund_p9_lesson_title: 'Take Action Today',
    nova_fund_p9_lesson: 'Knowledge without action is nothing. Pick one thing from this chapter and apply it this week.',
    nova_fund_p9_action: 'Write down one specific change you will make this week based on what you just learned.',
    no_waiter_calls: 'No waiter calls',
        hide_revenue_report: 'Hide Revenue Report',
    // ===== REVENUE PAGES =====
    nova_rev_p1_title: 'Understanding Restaurant Revenue',
    nova_rev_p1_lesson1_title: 'What Is Revenue?',
    nova_rev_p1_lesson1: 'Revenue is the total money your restaurant earns from all sales — food, drinks, delivery, and additional services. It is NOT the same as profit.',
    nova_rev_p1_lesson2_title: 'Where Revenue Comes From',
    nova_rev_p1_lesson2: 'Dine-in, takeaway, delivery, catering, and events. Each channel has different margins.',
    nova_rev_p1_example: 'If you sell 100 burgers at ETB 250, that is ETB 25,000 in revenue — not profit, because you still have to subtract the cost of ingredients, labor, and overhead.',
    nova_rev_p1_lesson3_title: 'The Simple Formula',
    nova_rev_p1_lesson3: 'Revenue = Orders × Average Order Value. Both numbers matter equally.',
    nova_rev_p1_insight: 'Your week revenue is ETB {week} with an average order of ETB {aov} across {orders} orders. Adding just ETB 50 to each order would add ETB {extra} weekly.',
    nova_rev_p1_action: 'Focus on raising your average order value (AOV). A small increase has a huge impact.',

    nova_rev_p2_title: 'The Three Revenue Streams',
    nova_rev_p2_lesson_title: 'Food, Drinks, and Delivery',
    nova_rev_p2_lesson: 'Most restaurants get 60-70% from food, 20-30% from drinks, and 10-20% from delivery. Drinks have the highest margin.',
    nova_rev_p2_example: 'A restaurant making ETB 100,000/week might earn ETB 70,000 from food, ETB 20,000 from drinks, and ETB 10,000 from delivery.',
    nova_rev_p2_action: 'Push drinks hard. Every meal should come with a drink suggestion.',

    nova_rev_p3_title: 'Average Order Value (AOV)',
    nova_rev_p3_lesson_title: 'The Most Important Number',
    nova_rev_p3_lesson: 'AOV is how much each customer spends on average per visit. It is calculated as: total revenue ÷ total orders.',
    nova_rev_p3_example: 'Burger + Fries + Drink = ETB 280 instead of ETB 320 separately. The customer feels they saved money, but you sold three items instead of one.',
    nova_rev_p3_insight: 'Your current revenue per customer is ETB {perCustomer}. If you added just one drink, that would jump to ETB {withExtra}.',

    nova_rev_p4_title: 'Reading Revenue Charts',
    nova_rev_p4_lesson_title: 'What Your Dashboard Tells You',
    nova_rev_p4_lesson: 'Your dashboard shows revenue by day, by hour, and by category. Use it to spot patterns.',
    nova_rev_p4_insight: 'Your busiest hour is {hour}. Make sure you have your fastest staff on during this time.',
    nova_rev_p4_action: 'If Tuesdays are slow, launch a Tuesday special. If 2-5 PM is dead, run a happy hour.',

    // ===== SALES PAGES =====
    nova_sales_p1_title: 'Turning Visitors Into Buyers',
    nova_sales_p1_lesson_title: 'The First Impression',
    nova_sales_p1_lesson: 'From the moment a customer walks in, every detail sells. Greeting, menu design, lighting, and staff attitude all affect what they order.',
    nova_sales_p1_mistake: 'Ignoring walk-ins because you are busy with existing customers. Every person who walks in is a sale waiting to happen.',
    nova_sales_p1_action: 'Greet every customer within 30 seconds of them entering. Acknowledge waiting customers.',
    
    category: 'Category',
    description: 'Description',
    
    
    
    edit: 'Edit',
    
    save: 'Save',
    cancel: 'Cancel',
    items: 'items',
    showing: 'Showing',
    categories: 'Categories',
    
    nova_sales_p2_title: 'Upselling and Cross-Selling',
    nova_sales_p2_lesson1_title: 'What Is Upselling?',
    nova_sales_p2_lesson1: 'Upselling is suggesting a bigger, better, or premium version of what the customer already wants. "Would you like to make it large?"',
    nova_sales_p2_example1: 'Customer orders a burger. You say: "Would you like to add bacon and cheese for ETB 40 more?" They often say yes.',
    nova_sales_p2_lesson2_title: 'What Is Cross-Selling?',
    nova_sales_p2_lesson2: 'Cross-selling is suggesting a related item. "Would you like fries with that?" "Can I get you a drink?"',
    nova_sales_p2_example2: 'Customer orders pasta. You suggest garlic bread and a drink. If they say yes, order value goes from ETB 180 to ETB 260.',
    nova_sales_p2_insight: 'Your AOV is ETB {aov}. If 20% of your customers add one drink, you would earn an extra ETB {extra} this week.',
    nova_sales_p2_action: 'Train staff to suggest one upsell and one cross-sell on every order. Track the impact.',

    nova_sales_p3_title: 'Handling Objections',
    nova_sales_p3_lesson1_title: 'Why Customers Say No',
    nova_sales_p3_lesson1: 'Customers hesitate for three reasons: price, uncertainty, or not being hungry enough. Knowing why lets you respond well.',
    nova_sales_p3_lesson2_title: 'The Right Response',
    nova_sales_p3_lesson2: 'Never argue. Acknowledge, reassure, offer an alternative. "I understand — our small size is only ETB 180, would that work?"',
    nova_sales_p3_example: 'Customer says the steak is expensive. Instead of defending the price, explain the quality: "It is grass-fed beef, cooked to order. Many customers say it is the best steak in the area."',
    nova_sales_p3_insight: 'Your menu has {count} items. Reading your descriptions carefully and improving them will convert more orders.',

    // ===== MENU ENGINEERING PAGES =====
    nova_menu_eng_p1_title: 'Menu Psychology',
    nova_menu_eng_p1_lesson_title: 'Customers Do Not Read, They Scan',
    nova_menu_eng_p1_lesson: 'The average customer spends 109 seconds looking at a menu. Your job is to guide their eyes to the items you want them to order.',
    nova_menu_eng_p1_mistake: 'Listing 80 items with no structure. Too many choices confuse customers and slow down ordering.',
    nova_menu_eng_p1_insight: 'You have {count} items on your menu. Consider cutting down to 30-40 highest-margin items.',

    nova_menu_eng_p2_title: 'The Menu Matrix',
    nova_menu_eng_p2_lesson1_title: 'Four Categories of Menu Items',
    nova_menu_eng_p2_lesson1: 'Every item falls into one of four categories based on popularity and profit: Stars (high popularity, high profit), Puzzles (low popularity, high profit), Plowhorses (high popularity, low profit), Dogs (low popularity, low profit).',
    nova_menu_eng_p2_lesson2_title: 'What To Do With Each',
    nova_menu_eng_p2_lesson2: 'Stars: promote heavily. Puzzles: reposition on the menu. Plowhorses: raise price slightly. Dogs: remove or reinvent.',
    nova_menu_eng_p2_mistake: 'Keeping Dogs on the menu because "customers might want them". Every dead item takes up space and costs you money.',
    nova_menu_eng_p2_insight: 'Your most-ordered item is "{item}". Make sure it is prominently placed on your menu.',
    nova_menu_eng_p2_action: 'List your top 10 items and label each one Star, Puzzle, Plowhorse, or Dog. Take action on each.',

    nova_menu_eng_p3_title: 'Menu Design That Sells',
    nova_menu_eng_p3_lesson_title: 'Layout, Colors, and Words',
    nova_menu_eng_p3_lesson: 'Where items sit on the page, what colors you use, and how you describe dishes all change what customers order.',
    nova_menu_eng_p3_mistake: 'Using currency symbols (ETB) next to every price. Studies show removing them increases spending by up to 8%.',
    
    kitchen_orders: 'Kitchen Orders',
    all_orders_completed: 'All orders completed! 🎉',
    // ===== SMART PRICING PAGES =====
    nova_smart_pricing_p1_title: 'Pricing Fundamentals',
    nova_smart_pricing_p1_lesson1_title: 'Cost Plus vs Value Based',
    nova_smart_pricing_p1_lesson1: 'Cost-plus pricing: cost × 3. Value-based pricing: what the customer is willing to pay. The best restaurants use both.',
    nova_smart_pricing_p1_example: 'A dish costing ETB 80 to make: cost-plus = ETB 240. But if customers happily pay ETB 320 for it, price it at 320.',
    nova_smart_pricing_p1_lesson2_title: 'The 3x Rule',
    nova_smart_pricing_p1_lesson2: 'A general guideline: price each dish at least 3× its ingredient cost. Anything less and you may not cover labor and overhead.',

    nova_smart_pricing_p2_title: 'Psychological Pricing',
    nova_smart_pricing_p2_lesson_title: 'Why ETB 299 Beats ETB 300',
    nova_smart_pricing_p2_lesson: 'Customers perceive ETB 299 as significantly cheaper than ETB 300. This is called charm pricing and it works.',
    nova_smart_pricing_p2_mistake: 'Rounding prices to whole numbers. Always use .99, .95, or .90 endings.',
    nova_smart_pricing_p2_example: 'Burger at ETB 299 instead of ETB 300. Over 1000 orders per month, that is a small difference in perception but a big one in volume.',
    nova_smart_pricing_p2_action: 'Reprice your top 10 items using charm pricing. Track order volume for 30 days.',

    nova_smart_pricing_p3_title: 'Price Anchoring',
    nova_smart_pricing_p3_lesson1_title: 'The Decoy Effect',
    nova_smart_pricing_p3_lesson1: 'Place a high-priced item near a similar but lower-priced item. The high price makes the lower price look like a deal.',
    nova_smart_pricing_p3_lesson2_title: 'Menu Order Matters',
    nova_smart_pricing_p3_lesson2: 'Put high-margin items first and last on each menu section. The middle items get less attention.',
    nova_smart_pricing_p3_example: 'Menu lists: Steak ETB 850, Chicken ETB 480, Pasta ETB 320. The steak makes the chicken look reasonable.',
    nova_smart_pricing_p3_insight: 'Your current AOV is ETB {aov}. Apply anchoring and charm pricing to raise this by 10-15% without losing customers.',
    calculate_payroll: 'Calculate Payroll',
    export_csv: 'Export CSV',
    simple_payment_note: 'Simple Payment: Pay = Days Present × Daily Rate',
    simple_payment_sub: 'Only days worked are counted. No pay for absent days.',
    
    total_payroll: 'Total Payroll',
    total_present_days: 'Total Present Days',
    staff_name: 'STAFF NAME',
    role: 'ROLE',
        
    
    
    
    
    
    
    daily_rate: 'DAILY RATE',
    present_days: 'PRESENT DAYS',
    absent_days: 'ABSENT DAYS',
    total_pay: 'TOTAL PAY',
    
    
    view: 'View',
    working_days: 'Working Days',
    month_january: 'January',
    month_february: 'February',
    month_march: 'March',
    month_april: 'April',
    month_may: 'May',
    month_june: 'June',
    month_july: 'July',
    month_august: 'August',
    month_september: 'September',
    month_october: 'October',
    month_november: 'November',
    month_december: 'December',
        uncategorized: 'Uncategorized',
    // ===== VISUAL LABELS =====
    nova_customers_label: 'Customers',
    nova_avg_order_label: 'Avg Order',
    nova_revenue_label: 'Revenue',
    nova_food_cost: 'Food Cost',
    nova_labor: 'Labor',
    nova_expenses: 'Expenses',
    nova_promote: 'Promote',
    nova_adjust_price: 'Adjust Price',
    nova_promote_more: 'Promote More',
    nova_consider_remove: 'Consider Remove',
    nova_high_popularity: 'high popularity',
    nova_low_popularity: 'low popularity',
    nova_high_profit: 'high profit',
    nova_low_profit: 'low profit',
    nova_restock_now: 'Restock Now',
    nova_order_soon: 'Order Soon',
    nova_good: 'Good',
    nova_faster_service: 'Faster service',
    nova_better_accuracy: 'Better order accuracy',
    nova_cleaner_tables: 'Cleaner tables',
    nova_friendlier: 'Friendlier communication',
    nova_percent_target: '% of monthly waste reduction target',
        // ===== NOVA GUIDE (EN) =====
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
// Waiter Reports page
waiter_reports_title: 'Waiter Reports & Activity',
restaurant_label: 'Restaurant',
auto_refresh_note: 'refreshes automatically every 3 seconds.',

last_7_days: 'Last 7 days',
last_30_days: 'Last 30 days',
all_time: 'All time',

// Tabs
tab_waiter_performance: 'Waiter Performance',
tab_waiter_calls: 'Waiter Calls',
tab_incidents: 'Incidents',

// Toolbar
csv: 'CSV',
json: 'JSON',
print: 'Print',
delete: 'Delete',
resolve: 'Resolve',
in_range: 'in range',
nothing_to_export: 'Nothing to export',
generated_at: 'Generated',


// Confirmations
confirm_delete_calls: 'Delete {n} call(s) in this range?',
confirm_delete_problems: 'Delete {n} problem(s) in this range?',
confirm_delete_incidents: 'Delete {n} incident(s) in this range?',

// Table columns
col_waiter: 'Waiter',
col_orders: 'Orders',
col_completed: 'Completed',
col_cancelled: 'Cancelled',
col_calls: 'Calls',
col_accepted: 'Accepted',
col_missed: 'Missed',
col_avg_response: 'Avg Response',
col_tables: 'Tables',
col_table: 'Table',
col_requested: 'Requested',
col_response: 'Response',
col_status: 'Status',
col_order_hash: 'Order #',
col_issue: 'Issue',
col_description: 'Description',
col_reported_by: 'Reported By',
col_time: 'Time',
col_action: 'Action',
col_priority: 'Priority',
col_type: 'Type',
col_area: 'Area',

// Empty states
no_activity_period: 'No activity in this period',
no_calls_period: 'No calls in this period',
no_problems_reported: 'No problems reported',
no_incidents_reported: 'No incidents reported',

// Report titles
report_waiter_performance: 'Waiter Performance Report',
report_waiter_calls: 'Waiter Calls Report',
report_order_problems: 'Order Problems Report',
report_incidents: 'Incident Reports',

// Status labels
status_pending: 'Pending',
status_accepted: 'Accepted',
status_assigned: 'Assigned',
status_completed: 'Completed',
status_missed: 'Missed',
status_open: 'Open',
status_resolved: 'Resolved',

// Issue labels
issue_wrong_order: 'Wrong Order',
issue_missing_item: 'Missing Item',
issue_cancelled: 'Customer Cancelled',
issue_kitchen_delay: 'Kitchen Delay',
issue_unavailable: 'Food Unavailable',
issue_complaint: 'Customer Complaint',
issue_payment: 'Payment Problem',
issue_other: 'Other',

// Incident labels
incident_complaint: 'Customer Complaint',
incident_equipment: 'Broken Equipment',
incident_spill: 'Food Spilled',
incident_unsafe: 'Unsafe Situation',
incident_kitchen: 'Kitchen Problem',
incident_pos: 'POS/Payment Problem',
incident_qr: 'QR/Menu Problem',
incident_staff: 'Staff Problem',
incident_cleaning: 'Cleaning Required',
    // ===== CHAPTER 1 =====
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    

    // ===== CHAPTER 2 =====
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    

    // ===== CHAPTER 3 =====
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    

    // ===== CHAPTER 4 =====
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    

    // ===== CHAPTER 5 =====
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    

    // ===== NOVA GUIDE UI LABELS (EN) =====
        add_item: 'Add Item',
    ng_brand: 'Nova Guide',
    ng_title: 'NOVA GUIDE',
    ng_subtitle: 'Restaurant management course',
    ng_lesson: 'Lesson',
    ng_example: 'Example',
    ng_mistake: 'Common Mistake',
    ng_action: 'What To Do',
    ng_nova_insight: 'Nova Insight',
    ng_close: 'Close',
    ng_previous: 'Previous',
    ng_next: 'Next',
    ng_finish: 'Finish',
    ng_start_reading: 'Start Reading',
    ng_back_library: 'Back to Library',
    ng_chapter: 'Chapter',
    ng_of: 'of',
        delete_all: 'Delete All',
            photos_auto_delete_24h: 'Photos automatically delete after 24 hours',
    ng_chapters: 'chapters',
    ng_orders: 'ORDERS',
    ng_avg_order: 'AVG ORDER',
    ng_revenue: 'Revenue',
    ng_what_if_aov: 'What if AVG ORDER goes from ETB',
    ng_additional_revenue: 'additional revenue',
    ng_food: 'Food',
    ng_drinks: 'Drinks',
    ng_delivery: 'Delivery',
    ng_burger: 'Burger',
    ng_steak: 'Steak',
    ng_pasta: 'Pasta',
    ng_salad: 'Salad',
    ng_star: 'STAR',
    ng_puzzle: 'PUZZLE',
    ng_plowhorse: 'PLOW HORSE',
    ng_dog: 'DOG',
    ng_food_costs: 'Food costs',
    ng_labor: 'Labor',
    ng_rent_utilities: 'Rent/utilities',
    ng_other_expenses: 'Other expenses',
    ng_profit: 'Profit',

    ng_ch1_title: 'Restaurant Owner Fundamentals',
    ng_ch1_sub: 'Know the basics',
    ng_ch1_desc: 'The 9 fundamentals every restaurant owner must know to run a profitable business.',
    ng_ch1_p1_title: 'Know Your Numbers',
    ng_ch1_p1_l_title: 'You cannot improve what you do not measure',
    ng_ch1_p1_l_body: 'Every successful restaurant owner knows these numbers by heart: daily revenue, weekly revenue, average order value, food cost %, labor cost %, and profit margin. If you cannot state these numbers right now, that is your first priority.',
    ng_ch1_p1_mistake: 'Many owners only look at total revenue in the bank account. They do not track food cost %, labor cost %, or profit margin. When costs rise slowly, they do not notice until profit disappears.',
    ng_ch1_p1_action: 'Write down these 5 numbers every day for 2 weeks: Revenue, Orders, Average Order Value, Food Cost %, Labor Cost %. This creates your baseline.',
    ng_ch1_p1_insight: "Your weekly revenue is ETB {week} with {orders} orders. Start by tracking today's revenue daily for 2 weeks.",
    ng_ch1_p2_title: 'Know Your Customers',
    ng_ch1_p2_l_title: 'Your customers are not "everyone"',
    ng_ch1_p2_l_body: 'Great restaurants know exactly who their customer is. Are they families? Young professionals? Students? Each group wants different things — price, speed, quality, or atmosphere. You cannot serve all four at once.',
    ng_ch1_p2_mistake: 'Trying to please everyone leads to an unclear identity. Customers get confused about what your restaurant stands for.',
    ng_ch1_p2_action: 'Ask 10 customers why they chose your restaurant. Write down their exact words. You will discover your real identity.',
    ng_ch1_p3_title: 'Know Your Menu',
    ng_ch1_p3_l_title: 'Every item must earn its place',
    ng_ch1_p3_l_body: 'Not every item on your menu sells well. Some are stars, some are dogs. A profitable menu is not the longest one — it is the one where every item has a purpose.',
    ng_ch1_p3_insight: 'You currently have {count} items. If more than 25, consider removing the lowest performers.',
    ng_ch1_p4_title: 'Know Your Costs',
    ng_ch1_p4_l_title: 'Every dish has a full cost, not just ingredients',
    ng_ch1_p4_l_body: 'When pricing a dish, you must include: ingredient cost, portion labor, packaging, and overhead. A dish with 40% ingredient cost but 15% labor cost is not as profitable as it looks.',
    ng_ch1_p4_example: 'Burger priced ETB 200:\n• Ingredients: ETB 70\n• Labor: ETB 25\n• Packaging: ETB 10\n• Overhead: ETB 30\nTotal cost = ETB 135\nReal profit = ETB 65 (32.5%)',
    ng_ch1_p5_title: 'Know Your Staff',
    ng_ch1_p5_l_title: 'Your staff is your operational engine',
    ng_ch1_p5_l_body: 'A restaurant with average food and excellent staff beats a restaurant with excellent food and average staff. Invest in training, treat them fairly, and they will carry your business.',
    ng_ch1_p5_insight: 'You have {count} staff. A daily 5-minute huddle improves communication by 40%.',
    ng_ch1_p6_title: 'Know Your Inventory',
    ng_ch1_p6_l_title: 'Inventory is cash sitting on a shelf',
    ng_ch1_p6_l_body: 'Every kilogram of rice and liter of oil you buy is money that has not yet turned into revenue. Too much inventory ties up cash. Too little causes stockouts. Balance is the goal.',
    ng_ch1_p6_insight: 'You have {count} inventory items. {low} below threshold.',
    ng_ch1_p7_title: 'Know Your Busiest Periods',
    ng_ch1_p7_l_title: 'Revenue is not even across the week',
    ng_ch1_p7_l_body: 'Some hours and days are packed, others are dead. Knowing the pattern lets you schedule staff, prep food, and time promotions correctly.',
    ng_ch1_p7_insight: 'Your busiest hour is {hour}. Schedule your fastest staff then.',
    ng_ch1_p8_title: 'Listen to Real Feedback',
    ng_ch1_p8_l_title: 'Feedback is your cheapest consultant',
    ng_ch1_p8_l_body: 'Every complaint is a warning. Every compliment is a hint about what to double down on. Read feedback carefully — especially the low ratings.',
    ng_ch1_p8_insight: 'Average rating: {rating}★. Respond to all reviews within 24 hours.',
    ng_ch1_p9_title: 'Make Decisions Using Data',
    ng_ch1_p9_l_title: 'Gut feeling is not enough',
    ng_ch1_p9_l_body: 'Every major decision — hiring, expanding, changing the menu — should be backed by data. Your dashboard exists for this purpose. Use it.',
    ng_ch1_p9_action: 'Once a week, spend 20 minutes reviewing your dashboard. Write down 1 insight and 1 action.',

    ng_ch2_title: 'Mastering Restaurant Revenue',
    ng_ch2_sub: 'Understand the top line',
    ng_ch2_desc: 'What revenue really means, how to measure it, and the formula behind every successful restaurant.',
    ng_ch2_p1_title: 'What Revenue Really Means',
    ng_ch2_p1_l1_title: 'Revenue is not profit',
    ng_ch2_p1_l1_body: 'Revenue is the total amount of money generated from selling food, beverages, delivery, takeaway, and other services — before expenses are removed. A restaurant can have HIGH revenue and still LOSE money. That is why revenue should never be viewed alone.',
    ng_ch2_p1_l2_title: 'The 8 ways to view revenue',
    ng_ch2_p1_l2_body: '• Daily revenue\n• Weekly revenue\n• Monthly revenue\n• Revenue per order\n• Revenue per customer\n• Revenue by food category\n• Revenue by sales channel\n• Revenue by time of day',
    ng_ch2_p1_example: 'Revenue = Number of Orders × Average Order Value\n\n100 orders × ETB 250 = ETB 25,000',
    ng_ch2_p1_l3_title: 'The multiplier effect',
    ng_ch2_p1_l3_body: 'If the restaurant increases the average order from ETB 250 to ETB 300 without adding a single new customer:\n100 × ETB 300 = ETB 30,000\n\nThat is ETB 5,000 additional revenue from the same 100 orders.',
    ng_ch2_p1_insight: 'Your current weekly revenue: ETB {week}. Your AOV: ETB {aov}. Raising AOV by ETB 50 across {orders} orders = +ETB {extra} more revenue.',
    ng_ch2_p1_action: 'Do not only ask "How much money did I make?" Ask: "Where did my revenue come from, which customers generated it, which products, and when?"',
    ng_ch2_p2_title: 'Where Your Revenue Comes From',
    ng_ch2_p2_l_title: 'Revenue is not a single stream',
    ng_ch2_p2_l_body: 'Most restaurants earn from food, drinks, and delivery. But the mix matters. Drinks typically have 75-80% margin. Food has 60-70%. Delivery has 50-60% after fees. A restaurant with 50% drink sales is more profitable than one with 10% drink sales — even at the same total revenue.',
    ng_ch2_p2_example: 'Restaurant A: 100% food sales\nRestaurant B: 70% food, 30% drinks\n\nSame revenue ETB 100,000\nRestaurant A profit: ~ETB 30,000\nRestaurant B profit: ~ETB 35,000\n\nDrinks quietly add 15-20% to your profit.',
    ng_ch2_p2_action: 'Train staff to suggest a drink with every order. A simple "Would you like a juice with that?" can increase drink sales by 30%.',
    ng_ch2_p3_title: 'Understanding Revenue Per Customer',
    ng_ch2_p3_l_title: 'Not all customers spend the same',
    ng_ch2_p3_l_body: 'A couple might spend ETB 600. A student might spend ETB 100. The average is what matters. Track it weekly and watch the trend.',
    ng_ch2_p3_example: 'Revenue ETB 25,000 / 100 customers = ETB 250 per customer\n\nIf you can raise this to ETB 280 by upselling drinks and desserts:\n100 × ETB 280 = ETB 28,000\n\n+ETB 3,000 revenue from the same customers.',
    ng_ch2_p3_insight: 'Your revenue per customer is ETB {perCustomer}. Add one ETB 30 item per customer = ETB {withExtra} per customer.',
    ng_ch2_p4_title: 'Revenue by Time of Day',
    ng_ch2_p4_l_title: 'Your revenue has a rhythm',
    ng_ch2_p4_l_body: 'Every restaurant has peak hours and dead hours. Understanding this rhythm is how you schedule staff, prep ingredients, and run promotions that actually work.',
    ng_ch2_p4_insight: 'Your busiest hour: {hour}. Your slowest hours need targeted promotions.',
    ng_ch2_p4_action: 'Write down your revenue for every hour for one week. Identify the top 3 hours and the bottom 3 hours. Focus your first promotion on the bottom 3.',
    // ===== ORDERS / DASHBOARD PAGE (EN) =====
        no_campaigns: 'No campaigns yet',
    order_id: 'ORDER_ID',
    item: 'ITEM',
    table: 'TABLE',
    price: 'PRICE',
    status: 'STATUS',
    time: 'TIME',
    actions: 'ACTIONS',
    restaurant: 'Restaurant',
    refresh: 'Refresh',
    all: 'All',
    newest: 'Newest',
    oldest: 'Oldest',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
    preparing: 'Preparing',
    ready: 'Ready',
    pending_status: 'Pending',
    total: 'Total',
    subtotal: 'Subtotal',
    quantity: 'Quantity',
    amount: 'Amount',
    date: 'Date',
    customer: 'Customer',
    payment: 'Payment',
    paid: 'Paid',
    unpaid: 'Unpaid',
    cash: 'Cash',
    card: 'Card',
    select_status: 'Select Status',
    update_status: 'Update Status',
    no_orders_found: 'No orders found',
    loading_orders: 'Loading orders...',

    revenue_analysis_title: '📈 REVENUE ANALYSIS',
    today: 'Today',
    this_week: 'This Week',
    orders_today: 'Orders Today',
    action_plan: '📋 ACTION PLAN',
    upskill: 'Upsell Like a Pro',
    loyalty_program: 'Loyalty Program',
    happy_hour: 'Happy Hour',
    during_slow_hours: 'during slow hours',
    bundle_deals: 'Bundle Deals',
    order_value: 'order value',
    goal: '🎯 GOAL',
    revenue_goal: 'Increase revenue by 15% in 2 weeks',
    profit_analysis: '💰 PROFIT MARGIN ANALYSIS',
    current_margin: 'Current Margin',
    industry_average: 'Industry Average',
    boost_margins: 'TO BOOST MARGINS',
    reduce_food_cost: 'Reduce Food Cost',
    savings: 'savings',
    increase: 'increase',
    cut_waste: 'Cut Waste',
    optimize_menu: 'Optimize Menu',
    remove_low_margin_items: 'Remove low margin items',
    profit_target: 'Reach 35% profit margin in 1 month',
    total_expenses: 'Total Expenses',
    expense_ratio: 'Expense Ratio',
    cut_costs_now: 'CUT COSTS NOW',
    energy_costs: 'Energy Costs',
    food_waste: 'Food Waste',
    suppliers: 'Suppliers',
        morning_shift: 'Morning Shift',
    night_shift: 'Night Shift',
    start_time: 'Start Time',
    end_time: 'End Time',
        table_qr_codes: 'Table QR Codes',
    click_to_generate_qr: 'Click to generate QR',
    no_tables_configured_add_first: 'No tables configured. Add tables first.',
    individual_waiter_qr: 'Individual Waiter QR',
    labor_optimization: 'Labor Optimization',
    quick_win: '🚀 QUICK WIN FOR TODAY',
    review_top_5_items: 'Review your top 5 highest cost items',
    growth_strategy: '🚀 GROWTH STRATEGY',
    rating: 'Rating',
        no_tables_configured: 'No tables configured. Add your first table!',
    growth_plan: 'GROWTH PLAN',
    expand_offerings: 'Expand Services',
    increase_visibility: 'Increase Visibility',
    improve_operations: 'Improve Operations',
    build_community: 'Build Community',
    loyalty: 'loyalty',
    growth_goal: 'Increase revenue by 25% in 3 months',
    pricing_strategy: '💲 PRICING STRATEGY',
    avg_order_value: 'Average Order Value',
    price_range: 'Price Range',
    pricing_plan: 'PRICING PLAN',
    psychological_pricing: 'Psychological Pricing',
    sales: 'sales',
        day_sun: 'Sun',
    day_mon: 'Mon',
    day_tue: 'Tue',
    day_wed: 'Wed',
    day_thu: 'Thu',
    day_fri: 'Fri',
    day_sat: 'Sat',
    premium_pricing: 'Premium Pricing',
    bundle_pricing: 'Bundle Pricing',
    dynamic_pricing: 'Dynamic Pricing',
    pricing_goal: 'Increase average order value by 15%',
    staff_performance: '👥 STAFF PERFORMANCE',
    total_staff: 'Total Staff',
    present: 'Present',
    absent: 'Absent',
    pending_orders: 'Pending Orders',
    efficiency_score: 'Efficiency Score',
    improve_team: 'IMPROVE YOUR TEAM',
    training_program: 'Training Program',
    motivation_system: 'Motivation System',
    communication: 'Communication',
    daily_meeting: 'Daily 5-minute meeting',
    employee_of_month: 'Employee of the Month',
    customer_satisfaction: 'customer satisfaction',
    staff_goal: 'Reduce pending orders to 2 during peak hours',
    ng_ch3_title: 'Increasing Sales',
    ng_ch3_sub: 'Two ways to grow',
    ng_ch3_desc: 'The math behind growth — and why increasing order value is often faster than finding new customers.',
    ng_ch3_p1_title: 'More Customers vs More Value',
    ng_ch3_p1_l_title: 'There are only two ways to grow revenue',
    ng_ch3_p1_l_body: '1. Get more customers\n2. Increase how much each customer spends\n\nMost owners focus only on #1. But #2 is usually cheaper, faster, and more reliable. Getting 50 new customers per day requires advertising, word of mouth, and luck. Increasing average order value requires only staff training and menu design.',
    ng_ch3_p1_mistake: 'Owners spend money on ads to bring in new customers — but lose them 2 weeks later because the experience is not strong enough to keep them.',
    ng_ch3_p1_action: 'Before spending money on ads, ask: "If 10 more customers came today, could we make them spend more?"',
    ng_ch3_p2_title: 'Increasing Average Order Value',
    ng_ch3_p2_l1_title: 'The 7 proven ways to increase order value',
    ng_ch3_p2_l1_body: '1. Add-ons (extra cheese, sauce, sides)\n2. Drinks (usually 80% margin)\n3. Side dishes (fries, salads)\n4. Desserts (high margin, easy sale)\n5. Meal combinations (bundle at small discount)\n6. Premium versions (bigger portion, better ingredients)\n7. Family packages (large orders)',
    ng_ch3_p2_example1: 'Customer orders:\nPasta — ETB 180\n\nRestaurant suggests:\nPasta + juice — ETB 230\n\nThe customer spends ETB 50 more.',
    ng_ch3_p2_l2_title: 'The golden rule of upselling',
    ng_ch3_p2_l2_body: 'Recommend something USEFUL to the customer. Do not force unnecessary products. If your staff suggests things aggressively or awkwardly, customers feel manipulated and stop trusting the restaurant.',
    ng_ch3_p2_example2: 'Good: "Would you like to add a mango juice with your pasta? It goes really well together."\n\nBad: "Do you want to add a juice? It is only ETB 50 more."',
    ng_ch3_p2_insight: 'Your AOV is ETB {aov}. If 20% of customers add a ETB 50 drink, weekly revenue rises by ETB {extra}.',
    ng_ch3_p2_action: 'Pick your top 3 selling items. For each, write one add-on suggestion for your staff to say. Practice it this week.',
    ng_ch3_p3_title: 'Increasing Repeat Customers',
    ng_ch3_p3_l1_title: 'Loyalty beats acquisition',
    ng_ch3_p3_l1_body: 'A restaurant does not become strong by constantly finding new customers. It becomes strong when customers come back. A customer who visits 3 times a month is worth 36 visits a year. A one-time customer is worth 1.',
    ng_ch3_p3_l2_title: 'The 8 pillars of repeat customers',
    ng_ch3_p3_l2_body: '1. Consistent food quality\n2. Consistent service\n3. Customer feedback listened to\n4. Loyalty programs\n5. Personalized offers\n6. Reliable ordering (no stockouts)\n7. Fast service\n8. Clean environment',
    ng_ch3_p3_example: '10 new customers per day (1-time): 10 visits\n10 repeat customers per day (visiting 3x/month): 30 visits\n\nSame traffic. 3x the revenue.',
    ng_ch3_p3_insight: 'You have {count} reviews. Customers who leave a review are 2x more likely to return. Always respond.',

    ng_ch4_title: 'Menu Engineering',
    ng_ch4_sub: 'Your menu is a business tool',
    ng_ch4_desc: 'The four-item framework (Star, Plow Horse, Puzzle, Dog) that professional restaurants use to design their menus.',
    ng_ch4_p1_title: 'Your Menu Is a Business Tool',
    ng_ch4_p1_l_title: 'A menu is not just a list of food',
    ng_ch4_p1_l_body: 'Every item on your menu has four critical numbers:\n1. Selling price\n2. Ingredient cost\n3. Profit per item\n4. Sales volume\n\nMost owners only track price and cost. The other two determine whether the item deserves to be on the menu at all.',
    ng_ch4_p1_mistake: 'Owners keep 40-item menus because "some customer might want that dish someday." Meanwhile 30 items barely sell and complicate inventory.',
    ng_ch4_p1_insight: 'You have {count} menu items. Professional restaurants typically run best with 20-30 focused items.',
    ng_ch4_p2_title: 'Popular vs Profitable — The Four Categories',
    ng_ch4_p2_l1_title: 'Every item falls into one of four boxes',
    ng_ch4_p2_l1_body: 'STARS — High sales + high profit. Promote these.\nPLOW HORSES — High sales + low profit. Customers love them, but costs need improving.\nPUZZLES — Low sales + high profit. Improve description, placement, or promotion.\nDOGS — Low sales + low profit. Consider changing or removing.',
    ng_ch4_p2_l2_title: 'Why the matrix matters',
    ng_ch4_p2_l2_body: 'A 100-order Burger with ETB 50 profit = ETB 5,000 total profit.\nA 30-order Steak with ETB 150 profit = ETB 4,500 total profit.\n\nThey generate nearly the same profit — but the Burger requires 3x the work.',
    ng_ch4_p2_mistake: 'Owners see 100 burger orders and assume the burger is the most profitable item. It is not always. Total profit matters, not order count.',
    ng_ch4_p2_insight: 'Your top seller: {item}. Check its profit margin — high volume does not always mean high profit.',
    ng_ch4_p2_action: 'List your top 10 selling items. Write profit per item next to each. Identify your Stars, Plow Horses, Puzzles, and Dogs.',
    ng_ch4_p3_title: 'Removing Menu Items (Correctly)',
    ng_ch4_p3_l_title: 'How to safely remove a menu item',
    ng_ch4_p3_l_body: '1. Check its popularity for the last 60 days\n2. Check its total profit contribution\n3. Check whether it uses ingredients that no other dish uses\n4. Remove it quietly — do not announce it\n5. Listen for complaints in the first 2 weeks\n6. If 3+ customers ask for it back, return it as a special',
    ng_ch4_p3_mistake: 'Removing an item too quickly. Some items sell well during holidays or seasons — check yearly sales, not monthly.',

    ng_ch5_title: 'Smart Pricing',
    ng_ch5_sub: 'How to price food correctly',
    ng_ch5_desc: 'Cost-based pricing, competitor pricing, and when you should raise prices.',
    ng_ch5_p1_title: 'How to Price Food',
    ng_ch5_p1_l1_title: 'The 8 factors that determine price',
    ng_ch5_p1_l1_body: '1. Ingredient cost\n2. Portion size\n3. Labor (prep + cooking time)\n4. Packaging (especially for delivery)\n5. Operating expenses (rent, utilities)\n6. Competitor pricing\n7. Customer expectations\n8. Desired profit margin',
    ng_ch5_p1_example: 'Pasta dish:\n• Ingredients: ETB 50\n• Labor: ETB 20\n• Packaging: ETB 5\n• Overhead: ETB 15\n• Desired margin: 30%\n\nTotal cost = ETB 90\nTarget price = ETB 130',
    ng_ch5_p1_l2_title: 'The 30/30/30/10 rule',
    ng_ch5_p1_l2_body: 'A healthy restaurant runs at approximately:\n• 30% food cost\n• 30% labor cost\n• 30% operating expenses\n• 10% profit\n\nIf your food cost is above 35% or labor above 35%, review your pricing.',
    ng_ch5_p2_title: 'Do Not Price Based Only on Competitors',
    ng_ch5_p2_l_title: 'You are not your competitor',
    ng_ch5_p2_l_body: 'If another restaurant sells a meal for ETB 200, that does not automatically mean you should charge ETB 200. Your costs are different. Your ingredients are different. Your portions are different. Your location is different. Your rent is different.',
    ng_ch5_p2_mistake: 'Copying competitor prices drives a race to the bottom. Instead, compete on quality, service, and experience.',
    ng_ch5_p2_example: 'Competitor Burger: ETB 180, uses local beef, 120g patty\nYour Burger: ETB 280, uses imported beef, 200g patty, gourmet bun\n\nDo NOT drop your price to ETB 180. Justify the ETB 280 with quality.',
    ng_ch5_p2_action: 'Do a 3-restaurant comparison. Note price AND what the customer gets. Make sure your price is justified by quality, not just matching the market.',
    ng_ch5_p3_title: 'When Should You Increase Prices?',
    ng_ch5_p3_l1_title: 'The 6 warning signs that mean it is time to raise prices',
    ng_ch5_p3_l1_body: '1. Ingredient prices increased more than 10%\n2. Food margin is shrinking month over month\n3. Portion cost is too high relative to price\n4. Supplier prices changed recently\n5. The item is extremely popular (customers will accept an increase)\n6. The restaurant is consistently underpriced vs competitors',
    ng_ch5_p3_l2_title: 'How to raise prices correctly',
    ng_ch5_p3_l2_body: '1. Do not raise all prices at once\n2. Start with the most popular items (least resistance)\n3. Raise by ETB 5-15 at a time\n4. Watch sales for 2 weeks\n5. If sales drop more than 10%, you went too far\n6. If sales hold, raise another item',
    ng_ch5_p3_example: 'You raise Burger price from ETB 200 to ETB 215 (+7.5%)\n\nOld: 100 sales × ETB 200 = ETB 20,000\nNew: 96 sales × ETB 215 = ETB 20,640\n\nFewer sales but higher revenue. This is a win.',
    ng_ch5_p3_insight: 'Your AOV is ETB {aov}. If you raise your top 3 items by 5%, AOV rises ~ETB 8 without losing meaningful traffic.',
  },

  am: {
        
    
    
    
    
    
    
    
    
    
    
    
     
        
    
    simple_payment_note: 'ቀላል ክፍያ: ክፍያ = የተገኙ ቀናት × ዕለታዊ ደሞዝ',
    simple_payment_sub: 'የተሰሩ ቀናት ብቻ ይቆጠራሉ። ለቀሩ ቀናት ክፍያ የለም።',
    
    
    
    
    
    
    
    
    
    
    
        delete_all: 'ሁሉንም ሰርዝ',
    
    
    month_january: 'ጃንዋሪ',
    month_february: 'ፌብሩዋሪ',
    month_march: 'ማርች',
    month_april: 'ኤፕሪል',
    month_may: 'ሜይ',
    month_june: 'ጁን',
    month_july: 'ጁላይ',
    month_august: 'ኦገስት',
    month_september: 'ሴፕቴምበር',
    month_october: 'ኦክቶበር',
    month_november: 'ኖቬምበር',
    month_december: 'ዲሴምበር',
    order_id: 'የትዕዛዝ መለያ',
    
    
    
    
    time: 'ሰዓት',
    
    
    
    all: 'ሁሉም',
    newest: 'አዲስ',
    oldest: 'አሮጌ',
    delivered: 'ተላልፏል',
    cancelled: 'ተሰርዟል',
    preparing: 'በመዘጋጀት ላይ',
    ready: 'ዝግጁ',
    pending_status: 'በመጠበቅ ላይ',
    
    subtotal: 'ንዑስ ጠቅላላ',
    
    amount: 'መጠን',
    date: 'ቀን',
    customer: 'ደንበኛ',
    payment: 'ክፍያ',
    paid: 'ተከፍሏል',
    unpaid: 'ያልተከፈለ',
    cash: 'ጥሬ ገንዘብ',
    card: 'ካርድ',
    select_status: 'ሁኔታ ይምረጡ',
    update_status: 'ሁኔታ አዘምን',
    no_orders_found: 'ምንም ትዕዛዞች አልተገኙም',
    loading_orders: 'ትዕዛዞችን በመጫን ላይ...',
    reloaded_staff: 'እንደገና ተጭኗል',
    loaded_staff: 'ተጭኗል',
    staff_members: 'ሰራተኞች',
    no_staff_found_localStorage: 'በlocalStorage ውስጥ ምንም ሰራተኛ አልተገኘም።',
    
    already_have_staff: 'አስቀድመው አለዎት',
    added_sample_staff: 'ተጨምሯል',
    sample_staff_members: 'ናሙና ሰራተኞች',
    confirm_delete_all_staff: '⚠️ ሁሉንም ሰራተኞች ማጥፋት? ይህ ሊቀለበስ አይችልም!',
    all_staff_deleted: 'ሁሉም ሰራተኞች ተሰርዘዋል',
    
    
    mark_absent: 'አልተገኘም',
    mark_present: 'ተገኝቷል',
    no_staff_yet: 'እስካሁን ምንም ሰራተኞች የሉም',
    edit_staff: 'ሰራተኛ አስተካክል',
    
    
    
    
    
    
    status: 'ሁኔታ',
    
    refresh: 'አድስ',
    
    // ===== NOVA HELP / AI PANELS (AM) =====
        no_campaigns: 'እስካሁን ምንም ዘመቻዎች የሉም',
    revenue_analysis_title: '📈 የገቢ ትንታኔ',
    
    this_week: 'በዚህ ሳምንት',
    orders_today: 'የዛሬው ትዕዛዞች',
    action_plan: '📋 የእርምጃ እቅድ',
    upskill: 'እንደ ፕሮ ሽያጭ ጨምር',
    loyalty_program: 'የታማኝነት ፕሮግራም',
    happy_hour: 'የደስታ ሰዓት',
    during_slow_hours: 'በዝግታ ሰዓቶች',
    bundle_deals: 'የቡንድ ቅናሾች',
    order_value: 'የትዕዛዝ ዋጋ',
    goal: '🎯 ግብ',
    revenue_goal: 'በ2 ሳምንታት ውስጥ ገቢን በ15% ያሳድጉ',
    profit_analysis: '💰 የትርፍ ህዳግ ትንታኔ',
    current_margin: 'አሁን ያለው ህዳግ',
    industry_average: 'የኢንዱስትሪ አማካይ',
    boost_margins: 'ትርፍ ህዳግዎን ለማሳደግ',
    reduce_food_cost: 'የምግብ ወጪ ቀንስ',
    savings: 'ቁጠባ',
    increase: 'ጭማሪ',
    cut_waste: 'ቆሻሻ ቀንስ',
    optimize_menu: 'ምናሌ አሻሽል',
    remove_low_margin_items: 'ዝቅተኛ ትርፍ ያላቸውን ያስወግዱ',
    profit_target: 'በ1 ወር ውስጥ 35% ትርፍ ህዳግ ላይ ይድረሱ',
    total_expenses: 'ጠቅላላ ወጪ',
    expense_ratio: 'የወጪ ጥምርታ',
    cut_costs_now: 'ወጪዎችን ይቁረጡ',
    energy_costs: 'የኢነርጂ ወጪዎች',
    food_waste: 'የምግብ ቆሻሻ',
    suppliers: 'አቅራቢዎች',
    labor_optimization: 'የሰው ኃይል ማመቻቸት',
    quick_win: '🚀 የዛሬው ፈጣን ድል',
    review_top_5_items: 'ከፍተኛ ወጪ ያላቸውን 5 ንጥረ ነገሮች ይገምግሙ',
    growth_strategy: '🚀 የእድገት ስትራቴጂ',
    rating: 'ደረጃ',
    growth_plan: 'የእድገት እቅድ',
    expand_offerings: 'አገልግሎቶችን ዘርጋ',
    increase_visibility: 'ታይነትን ጨምር',
    improve_operations: 'ስራዎችን አሻሽል',
    build_community: 'ማህበረሰብ ግንባታ',
    loyalty: 'ታማኝነት',
    growth_goal: 'በ3 ወራት ውስጥ ገቢን በ25% ያሳድጉ',
    pricing_strategy: '💲 የዋጋ አወጣጥ ስትራቴጂ',
    avg_order_value: 'አማካኝ የትዕዛዝ ዋጋ',
    price_range: 'የዋጋ ክልል',
    pricing_plan: 'የዋጋ አወጣጥ እቅድ',
    psychological_pricing: 'ሳይኮሎጂካል ዋጋ',
    sales: 'ሽያጭ',
    premium_pricing: 'ፕሪሚየም ዋጋ',
    bundle_pricing: 'ቡንድ ዋጋ',
    dynamic_pricing: 'ተለዋዋጭ ዋጋ',
    pricing_goal: 'አማካኝ የትዕዛዝ ዋጋ በ15% ያሳድጉ',
    staff_performance: '👥 የሰራተኞች አፈጻጸም',
    
    
    
        
    pending_orders: 'በመጠባበቅ ላይ ያሉ ትዕዛዞች',
    efficiency_score: 'የብቃት ውጤት',
    improve_team: 'ቡድንዎን ለማሻሻል',
    training_program: 'የስልጠና ፕሮግራም',
    motivation_system: 'የማበረታቻ ስርዓት',
    communication: 'ግንኙነት',
    daily_meeting: 'ዕለታዊ 5 ደቂቃ ስብሰባ',
    employee_of_month: 'የወሩ ሰራተኛ',
    customer_satisfaction: 'የደንበኛ እርካታ',
    staff_goal: 'በስራ ሰዓት በመጠባበቅ ላይ ያሉ ትዕዛዞችን ወደ 2 ይቀንሱ',
        
    
    
    
    
    
    
    // Waiter Reports page
waiter_reports_title: 'የአስተናጋጅ ሪፖርቶች እና እንቅስቃሴ',
restaurant_label: 'ምግብ ቤት',
auto_refresh_note: 'በየ3 ሰከንዱ በራስ-ሰር ይታደሳል።',
today: 'ዛሬ',
last_7_days: 'ያለፉት 7 ቀናት',
last_30_days: 'ያለፉት 30 ቀናት',
all_time: 'ሁሉም ጊዜ',

// Tabs
tab_waiter_performance: 'የአስተናጋጅ አፈጻጸም',
tab_waiter_calls: 'የአስተናጋጅ ጥሪዎች',
tab_incidents: 'ክስተቶች',

// Toolbar
csv: 'CSV',
json: 'JSON',


resolve: 'ፍታ',
in_range: 'በዚህ ክልል',
nothing_to_export: 'የሚላክ ነገር የለም',
generated_at: 'የተፈጠረበት',


// Confirmations
confirm_delete_calls: 'በዚህ ክልል ውስጥ {n} ጥሪ(ዎች) ይሰረዙ?',
confirm_delete_problems: 'በዚህ ክልል ውስጥ {n} ችግር(ዎች) ይሰረዙ?',
confirm_delete_incidents: 'በዚህ ክልል ውስጥ {n} ክስተት(ዎች) ይሰረዙ?',

// Table columns
col_waiter: 'አስተናጋጅ',
col_orders: 'ትዕዛዞች',
col_completed: 'የተጠናቀቁ',
col_cancelled: 'የተሰረዙ',
col_calls: 'ጥሪዎች',
col_accepted: 'የተቀበሉ',
col_missed: 'ያመለጡ',
col_avg_response: 'አማካይ ምላሽ',
col_tables: 'ጠረጴዛዎች',
col_table: 'ጠረጴዛ',
col_requested: 'የተጠየቀ',
col_response: 'ምላሽ',
col_status: 'ሁኔታ',
col_order_hash: 'ትዕዛዝ #',
col_issue: 'ችግር',
col_description: 'መግለጫ',
col_reported_by: 'የመረጠው',
col_time: 'ሰዓት',
col_action: 'እርምጃ',
col_priority: 'ቅድሚያ',
col_type: 'ዓይነት',
col_area: 'አካባቢ',

// Empty states
no_activity_period: 'በዚህ ጊዜ ውስጥ እንቅስቃሴ የለም',
no_calls_period: 'በዚህ ጊዜ ውስጥ ጥሪ የለም',
no_problems_reported: 'የተመዘገበ ችግር የለም',
no_incidents_reported: 'የተመዘገበ ክስተት የለም',

// Report titles
report_waiter_performance: 'የአስተናጋጅ አፈጻጸም ሪፖርት',
report_waiter_calls: 'የአስተናጋጅ ጥሪዎች ሪፖርት',
report_order_problems: 'የትዕዛዝ ችግሮች ሪፖርት',
report_incidents: 'የክስተት ሪፖርቶች',

// Status labels
status_pending: 'በመጠባበቅ ላይ',
status_accepted: 'ተቀብሏል',
status_assigned: 'ተመድቧል',
status_completed: 'ተጠናቅቋል',
status_missed: 'አልፏል',
status_open: 'ክፍት',
status_resolved: 'ተፈትቷል',

// Issue labels
issue_wrong_order: 'የተሳሳተ ትዕዛዝ',
issue_missing_item: 'የጎደለ ዕቃ',
issue_cancelled: 'ደንበኛ ሰርዟል',
issue_kitchen_delay: 'የኩሽና መዘግየት',
issue_unavailable: 'ምግብ አልተገኘም',
issue_complaint: 'የደንበኛ ቅሬታ',
issue_payment: 'የክፍያ ችግር',
issue_other: 'ሌላ',

// Incident labels
incident_complaint: 'የደንበኛ ቅሬታ',
incident_equipment: 'የተበላሸ መሳሪያ',
incident_spill: 'ምግብ ፈሷል',
incident_unsafe: 'ደህንነቱ ያልተጠበቀ ሁኔታ',
incident_kitchen: 'የኩሽና ችግር',
incident_pos: 'የPOS/ክፍያ ችግር',
incident_qr: 'የQR/ምናሌ ችግር',
incident_staff: 'የሰራተኛ ችግር',
incident_cleaning: 'ጽዳት ያስፈልጋል',
        // ===== SETTINGS / PROFILE (AM) =====
    profile: 'መገለጫ',
    security: 'ደህንነት',
    business: 'ንግድ',
    profile_information: 'የመገለጫ መረጃ',
    full_name: 'ሙሉ ስም',
    email_address: 'ኢሜይል አድራሻ',
    phone_number: 'ስልክ ቁጥር',
    role: 'ሚና',
    upload: 'ስቀል',
    remove: 'አስወግድ',
    reset: 'ዳግም አስጀምር',
    save_profile: 'መገለጫ አስቀምጥ',
    super_admin: 'ሱፐር አድሚን',
    upload_photo: 'ፎቶ ስቀል',
    photo_upload_info: 'የካሜራ አዶን ወይም ስቀል ቁልፍን ጠቅ ያድርጉ (PNG, JPG, ከፍተኛ 5MB)',
    enter_full_name: 'ሙሉ ስምዎን ያስገቡ',
    enter_email_address: 'ኢሜይል አድራሻዎን ያስገቡ',
    enter_phone_number: 'ስልክ ቁጥርዎን ያስገቡ',
    confirm_delete_review: 'የዚህን ደንበኛ ግምገማ ማጥፋት እርግጠኛ ነዎት ከ',
    review_from: 'ግምገማ ከ',
    deleted: 'ተሰርዟል',
    confirm_clear_all_reviews: 'ሁሉንም የደንበኛ ግምገማዎች ማጥፋት እርግጠኛ ነዎት?',
    all_reviews_cleared: 'ሁሉም ግምገማዎች ተሰርዘዋል',
    
    
    
    
    no_customer_reviews_yet: 'እስካሁን ምንም የደንበኛ ግምገማ የለም',
    anonymous: 'ስም የለሽ',
    na: 'የለም',
    
    
        morning_shift: 'የጠዋት ፈረቃ',
    night_shift: 'የምሽት ፈረቃ',
    start_time: 'የመጀመሪያ ሰዓት',
    end_time: 'የመጨረሻ ሰዓት',
        no_waiter_calls: 'ምንም የአስተናጋጅ ጥሪዎች የሉም',
            hide_revenue_report: 'የገቢ ሪፖርት ደብቅ',
    // ===== BUSINESS SETTINGS (AM) =====
    business_financial_settings: 'የንግድ ፋይናንስ ቅንብሮች',
    business_settings_description: 'ለትክክለኛ ትርፍ እና ግብር ስሌት የራስዎን ተመኖች ያዘጋጁ',
    profit_margin_label: 'የትርፍ ህዳግ (%)',
    tax_rate_label: 'የግብር ተመን (%)',
    expense_rate_label: 'የወጪ ተመን (%)',
    refund_rate_label: 'የመመለስ ተመን (%)',
    save_settings: 'ቅንብሮችን አስቀምጥ',
    current_settings_label: 'አሁን ያሉ ቅንብሮች፡',
    example_calculation: 'ከETB 1000 ገቢ ጋር ምሳሌ፡',
    reset_to_defaults: 'ወደ ነባሪ ዳግም አስጀምር',
    current: 'አሁን ያለው',

    // ===== SECURITY (AM) =====
    change_password: 'የይለፍ ቃል ይቀይሩ',
    current_password: 'አሁን ያለው የይለፍ ቃል',
    new_password: 'አዲስ የይለፍ ቃል',
    confirm_password: 'የይለፍ ቃል ያረጋግጡ',
    update_password: 'የይለፍ ቃል ያዘምኑ',
    weak: 'ደካማ',
    fair: 'መካከለኛ',
    good: 'ጥሩ',
    strong: 'ጠንካራ',
    two_factor_authentication: 'ሁለት-ደረጃ ማረጋገጫ',
    six_digit_code: '6-አሃዝ ኮድ',
    enable_2fa: '2FA አንቃ',
    enabled: '✅ ነቅቷል',
    disable_2fa_confirm: '⚠️ ሁለት-ደረጃ ማረጋገጫን ማሰናከል?',
    verify: 'አረጋግጥ',
    resend_code: 'ኮድ እንደገና ላክ',
    invalid_code: '❌ የተሳሳተ 6-አሃዝ ኮድ። እባክዎ እንደገና ይሞክሩ።',
    pin_security: 'PIN ደህንነት',
    current_pin: 'አሁን ያለው PIN',
    new_pin: 'አዲስ PIN',
    confirm_pin: 'PIN ያረጋግጡ',
    update_pin: 'PIN ያዘምኑ',
    set_pin: 'PIN ያዘጋጁ',
    security_tips: 'የደህንነት ምክሮች',
    tip_8_characters: 'ቢያንስ 8 ፊደላት ይጠቀሙ',
    tip_uppercase_lowercase: 'አቢይ እና ትንሽ ፊደላት ያካትቱ',
    tip_numbers_special: 'ቁጥሮች እና ልዩ ምልክቶች ይጨምሩ',
    tip_avoid_common: 'የተለመዱ የይለፍ ቃሎችን አይጠቀሙ',
    peak_hour: 'ከፍተኛ ሰዓት',
    most_orders: 'ብዙ ትዕዛዞች',
    // ===== GENERAL / MISC (AM) =====
    edit_settings: 'ቅንብሮችን ያርትዑ',
    restaurant_name: 'የሬስቶራንት ስም',
    owner: 'ባለቤት',
    phone: 'ስልክ',
    email: 'ኢሜይል',
    address: 'አድራሻ',
    last_updated: 'የመጨረሻ ዝመና',
    click_to_change_photo: 'ፎቶ ለመቀየር ይጫኑ',
    dark_mode: '🌙 ጨለማ ሁነታ',
    light_mode: '☀️ ብርሃን ሁነታ',
    fullscreen: 'ሙሉ ማያ',
    exit_fullscreen: 'ከሙሉ ማያ ውጣ',
    all_systems_operational: 'ሁሉም ስርዓቶች እየሰሩ ናቸው',
    rate_us: 'ደረጃ ስጡን',
    how_was_your_experience: 'ልምድዎ እንዴት ነበር?',
    share_your_experience_optional: 'ልምድዎን ያካፍሉ (አማራጭ)',
    sending: 'በመላክ ላይ...',
    send: 'ላክ',
    poor: 'ደካማ',
    very_good: 'በጣም ጥሩ',
    excellent: 'እጅግ በጣም ጥሩ!',
    add_staff_member: 'ሰራተኛ ጨምር',
    role_placeholder: 'ሚና * (ለምሳሌ፡ አስተናጋጅ፣ ገንዘብ ተቀባይ፣ ሼፍ)',
    monthly_salary_30_days: 'ወርሃዊ ደሞዝ (30 ቀናት)',
    pin_optional: 'PIN (4 አሃዞች - አማራጭ)',
    how_it_works: 'እንዴት እንደሚሰራ',
    pay_formula_note: 'ክፍያ = ዕለታዊ ደሞዝ × የተገኙ ቀናት (በምዝገባ ላይ የተመሰረተ)',
    
    // ===== COMMON ACTIONS (AM) =====
        show_revenue_report: 'የገቢ ሪፖርት አሳይ',
    
    
    
    
    
    
    add: 'ጨምር',
    create: 'ፍጠር',
    update: 'አዘምን',
    
    filter: 'አጣራ',
    export: 'ወደ ውጭ ላክ',
    print: 'አትም',
    
    
    
    
    
    
    completed: 'ተጠናቅቋል',
    
    
    
    waiter_reports: 'የአስተናጋጅ ሪፖርቶች',
    // ===== SIDEBAR =====
    dashboard: 'ዳሽቦርድ',
    orders: 'ትዕዛዞች',
    menu_management: 'ምናሌ አስተዳደር',
    menu_generator: 'ምናሌ አዘጋጅ',
    kitchen: 'ኩሽና',
    tables: 'ጠረጴዛዎች',
    staff: 'ሰራተኞች እና ደሞዝ',
    customers: 'ደንበኞች',
    marketing: 'ግብይት',
    analytics: 'ትንታኔ',
    inventory: 'እቃዎች',
    finance: 'ፋይናንስ',
    customer_feedback: 'የደንበኛ አስተያየት',
    qr_management: 'QR አስተዳደር',
    attendance: 'መገኘት',
    shift_settings: 'የስራ ፈረቃ ቅንጅቶች',
    payroll: 'ደሞዝ',
    waiter_calls: 'የአስተናጋጅ ጥሪዎች',
    help_center: 'የእርዳታ ማዕከል',
    settings: 'ቅንጅቶች',
    logout: 'ውጣ',

    // ===== DASHBOARD =====
    today_revenue: 'የዛሬው ገቢ',
    today_orders: 'የዛሬው ትዕዛዝ',
    avg_rating: 'አማካኝ ደረጃ',
    busy_tables: 'የተጨናነቁ ጠረጴዛዎች',
    weekly_revenue_trends: 'ሳምንታዊ የገቢ አዝማሚያ',
    sales_by_category: 'በምድብ ሽያጮች',
    busiest_times: 'ከፍተኛ ሰዓቶች',
    top_selling_items: 'ከፍተኛ ሽያጭ ያላቸው እቃዎች',
    performance_overview: 'የአፈጻጸም አጠቃላይ እይታ',
    restaurant_dashboard: 'የሬስቶራንት ዳሽቦርድ',

    // ===== HELP CENTER / AI =====
    help_center_description: 'ለተለመዱ የሬስቶራንት ንግድ ጥያቄዎች ፈጣን መልሶች',
    common_questions: 'የተለመዱ ጥያቄዎች',
    search_questions: 'ጥያቄዎችን ይፈልጉ...',
    search: 'ፈልግ',
    ask_question: 'ጥያቄ ይጠይቁ...',
    no_response: 'ለዚህ ምድብ ምላሽ የለም።',
    ai_ready: 'ሬስቶራንትዎን በተሻለ ሁኔታ ለማስተዳደር እዚህ አለሁ! 🚀',
    clear_all: 'ሁሉንም አጽዳ',
    table_number_prefix: 'ጠረጴዛ',
    rating_label: 'ደረጃ',
    stars: 'ኮከቦች',
    from: 'ከ',
    
    // ===== GENERAL =====
    
    
    save_changes: 'ለውጦችን ያስቀምጡ',
    loading: 'በመጫን ላይ',
    error: 'ስህተት',
    success: 'ስኬት',
    warning: 'ማስጠንቀቂያ',
    
    info: 'መረጃ',
    yes: 'አዎ',
    no: 'አይ',
    ok: 'እሺ',
    done: 'ተከናውኗል',
    back: 'ተመለስ',
    next_text: 'ቀጣይ',
    finish: 'ጨርስ',
    confirm: 'አረጋግጥ',
    retry: 'እንደገና ሞክር',
    general: 'አጠቃላይ',
    // ===== DASHBOARD/MENU EXTRA (AM) =====
    
    
    
    
    
    
    
    
    
    item_name: 'እቃ',
    actions_col: 'ተግባራት',
    // ===== NOVA GUIDE =====
    nova_guide: 'ኖቫ መመሪያ',
    nova_guide_full_title: 'የተሟላ የሬስቶራንት አስተዳደር ኮርስዎ',
    nova_guide_sections_count: 'ክፍሎች',
    nova_guide_powered: 'በኖቫ የተጎላበተ',
    nova_guide_start: 'ማንበብ ይጀምሩ',
    nova_guide_read_now: 'አሁን ያንብቡ',
    nova_guide_chapters_count: 'ምዕራፎች',
    nova_guide_learn_pace: 'በፍጥነትዎ ይማሩ',
    nova_guide_back_library: 'ወደ ቤተ-መጽሐፍት ተመለስ',
    nova_guide_page: 'ገጽ',
    nova_guide_of: 'ከ',
    nova_guide_previous: 'ቀዳሚ',
    nova_guide_next: 'ቀጣይ',
    nova_guide_finish: 'ጨርስ',
    nova_guide_close: 'ዝጋ',
    nova_guide_nova_says: 'ኖቫ ይላል:',
    nova_guide_based_on_data: 'በመረጃዎ ላይ በመመስረት በ',
    nova_guide_insight: 'የኖቫ ግንዛቤ',
    nova_guide_restaurant_mgmt_course: 'የሬስቶራንት አስተዳደር ኮርስ',
    nova_chapter: 'ምዕራፍ',
    nova_of: 'ከ',
     load_orders: 'ትዕዛዞችን ጫን',
    no_tables_configured: 'ምንም ጠረጴዛዎች አልተዋቀሩም። የመጀመሪያ ጠረጴዛዎን ይጨምሩ!',
    // ===== NOVA SECTION TITLES =====
    nova_fundamentals_title: 'መሰረታዊ ነገሮች',
    nova_fundamentals_subtitle: 'የሬስቶራንት መሰረታዊ ነገሮች',
    nova_fundamentals_desc: 'ከዚህ ይጀምሩ — ሬስቶራንት ለማስተዳደር ማወቅ ያለብዎት ሁሉ።',
    
    
    
    item: 'እቃ',
    price: 'ዋጋ (ETB)',
    actions: 'ተግባራት',
    edit: 'አስተካክል',
    delete: 'ሰርዝ',
    
    cancel: 'ይቅር',
    
    
    
    total: 'ጠቅላላ',
    nova_rev_title: 'ገቢ እና ሽያጭ',
    nova_rev_subtitle: 'የገቢ እድገት',
    nova_rev_desc: 'በዋጋ አወጣጥ፣ በሽያጭ ማሳደግ እና በብልህ ስራዎች ተጨማሪ ገንዘብ እንዴት ማግኘት እንደሚችሉ ይማሩ።',

    nova_sales_title: 'የሽያጭ ጥበብ',
    nova_sales_subtitle: 'ብልህ ሽያጭ',
    nova_sales_desc: 'ተጨማሪ ጎብኚዎችን ወደ ገዢዎች ይለውጡ እና እያንዳንዱን ትዕዛዝ ይጨምሩ።',

    nova_menu_eng_title: 'የምናሌ ምህንድስና',
    nova_menu_eng_subtitle: 'የምናሌ ሳይንስ',
    nova_menu_eng_desc: 'ሽያጭን፣ ትርፍን እና የደንበኛ እርካታን የሚያሳድግ ምናሌ ይንደፉ።',

    nova_smart_pricing_title: 'ብልህ ዋጋ አወጣጥ',
    nova_smart_pricing_subtitle: 'የዋጋ ስትራቴጂ',
    nova_smart_pricing_desc: 'ደንበኞችን ሳያጡ ለትርፍ ዋጋ ያስቀምጡ።',

    // ===== FUNDAMENTALS PAGES =====
    nova_fund_p1_title: 'የሬስቶራንት አስተዳደር ምንድነው?',
    nova_fund_p1_lesson_title: 'አጠቃላይ ምስሉ',
    nova_fund_p1_lesson: 'የሬስቶራንት አስተዳደር ማለት እያንዳንዱን የሬስቶራንት ክፍል — ምግብ፣ ሰዎች፣ ገንዘብ እና ደንበኞች — ንግዱ እንዲያድግ እና ትርፋማ እንዲሆን የማስተዳደር ጥበብ ነው።',
    nova_fund_p1_mistake: 'ብዙ ባለቤቶች በምግብ ጥራት ላይ ብቻ ያተኩራሉ እና ቁጥሮችን ይዘነጋሉ። ምግብ አስፈላጊ ነው፣ ግን ገቢን፣ ወጪዎችን እና ደንበኞችን ካልከታተሉ ማደግ አይችሉም።',
    nova_fund_p1_action: 'በየቀኑ ጠዋት ዳሽቦርድዎን ይገምግሙ። የትናንትን ገቢ፣ ትዕዛዞች እና ከፍተኛ እቃዎችን ለመፈተሽ 5 ደቂቃ ያሳልፉ።',
    nova_fund_p1_insight: 'ሬስቶራንትዎ በዚህ ሳምንት ETB {week} አግኝቷል በ {orders} ትዕዛዞች። ይህ ለመገንባት ጠንካራ መሰረት ነው።',

    nova_fund_p2_title: 'ገቢ እና ትርፍ',
    nova_fund_p2_lesson_title: 'አንድ አይደሉም',
    nova_fund_p2_lesson: 'ገቢ የሚገባው ገንዘብ ሁሉ ነው። ትርፍ ለምግብ፣ ለሰራተኞች፣ ለኪራይ እና ለሌላ ነገር ከከፈሉ በኋላ የሚቀረው ነው።',
    nova_fund_p2_mistake: 'ከፍተኛ ገቢ ያለውን ጊዜ ማክበር ግን ገንዘብ ማጣት። አንድ ሬስቶራንት ETB 1,000,000 ማግኘት እና አሁንም መክሰር ይችላል።',
    nova_fund_p2_action: 'ሁለቱንም ቁጥሮች ለየብቻ ይከታተሉ። ትርፍ ክፍት እንዲሆኑ የሚያደርግዎ ነው።',

    nova_fund_p3_title: 'ምናሌዎ ሞተርዎ ነው',
    nova_fund_p3_lesson_title: 'ምናሌ ሁሉንም ይወስናል',
    nova_fund_p3_lesson: 'ምናሌዎ ምን እንደሚገዙ፣ እንዴት ሰራተኞችን እንደሚመድቡ እና ምን ያህል እንደሚያገኙ ይወስናል። በጣም አስፈላጊው የንግድ ውሳኔ ነው።',
    nova_fund_p3_insight: 'በአሁኑ ጊዜ {count} እቃዎች በምናሌዎ ላይ አሉ። ሁሉም ትርፋማ አይደሉም — አንዳንዶቹ ገንዘብ ያስወጣሉ።',

    nova_fund_p4_title: 'ደንበኞችዎን መረዳት',
    nova_fund_p4_lesson_title: 'እዚህ ማን ይመገባል?',
    nova_fund_p4_lesson: 'ደንበኞችዎ ማን እንደሆኑ ይወቁ — ተማሪዎች፣ ቤተሰቦች፣ ሰራተኞች፣ ቱሪስቶች። የተለያዩ ደንበኞች የተለያዩ ነገሮችን ይፈልጋሉ።',
    nova_fund_p4_example: 'ብዙ ደንበኞች ተማሪዎች ከሆኑ ለዋጋ ዋጋ ይስጡ። ብዙዎቹ ቤተሰቦች ከሆኑ የቡድን ምግቦችን ያቅርቡ። ቱሪስቶች ከሆኑ የአካባቢ ምግቦችን ያጎላሉ።',

    nova_fund_p5_title: 'ቡድንዎ አስፈላጊ ነው',
    nova_fund_p5_lesson_title: 'ሰራተኞች ይፈጥራሉ ወይም ያፈርሳሉ',
    nova_fund_p5_lesson: 'ጥሩ ሰራተኞች ጥሩ ተሞክሮዎችን ይፈጥራሉ። ደካማ ሰራተኞች ያፈርሳሉ። ጥሩ ሰዎችን መቅጠር፣ ማሰልጠን እና ማቆየት በጣም አስፈላጊ ኢንቨስትመንትዎ ነው።',
    nova_fund_p5_insight: '{count} የቡድን አባላት አሉዎት። እያንዳንዱ በቀጥታ የደንበኛ ተሞክሮዎን ይነካል።',

    nova_fund_p6_title: 'እቃ ገንዘብ ነው',
    nova_fund_p6_lesson_title: 'እያንዳንዱ እቃ ዋጋ አለው',
    nova_fund_p6_lesson: 'በመደርደሪያ ላይ ያለ እቃ የማይሰራ ገንዘብ ነው። ብዙ = ገንዘብ ተይዟል። ጥቂት = የተሸጠ ሽያጭ ጠፍቷል።',
    nova_fund_p6_insight: '{count} የእቃ እቃዎችን ይከታተላሉ። {low} ከገደባቸው በታች ናቸው — በቅርቡ እንደገና ያዙ።',

    nova_fund_p7_title: 'ጊዜ ገንዘብ ነው',
    nova_fund_p7_lesson_title: 'ከፍተኛ ሰዓቶች',
    nova_fund_p7_lesson: 'እያንዳንዱ ሬስቶራንት የተጨናነቁ እና ዝግታ ሰዓቶች አሉት። የእርስዎን መረዳት በትክክል ሰራተኞችን ለመመደብ እና ማስተዋወቂያዎችን በትክክለኛው ጊዜ ለማካሄድ ያስችልዎታል።',
    nova_fund_p7_insight: 'የእርስዎ በጣም የተጨናነቀ ሰዓት {hour} ነው። በዚህ ጊዜ ፈጣኖቹን ሰራተኞች ማስቀመጥዎን ያረጋግጡ።',

    nova_fund_p8_title: 'የደንበኛ ግምገማዎች',
    nova_fund_p8_lesson_title: 'ስም እድገትን ያመጣል',
    nova_fund_p8_lesson: 'አንድ መጥፎ ግምገማ 30 ደንበኞችን ሊያሳጣዎት ይችላል። አንድ ጥሩ ግምገማ 50 አዲስ ደንበኞችን ሊያመጣ ይችላል። እያንዳንዱ ግምገማ አስፈላጊ ነው።',
    nova_fund_p8_insight: 'የአሁኑ አማካኝ ደረጃዎ {rating} ነው። በየወሩ ከፍ ለማድረግ ይጣጣሩ።',

    nova_fund_p9_title: 'መጀመር',
    nova_fund_p9_lesson_title: 'ዛሬ እርምጃ ይውሰዱ',
    nova_fund_p9_lesson: 'ያለ እርምጃ እውቀት ምንም አይደለም። ከዚህ ምዕራፍ አንድ ነገር ይምረጡ እና በዚህ ሳምንት ይተግብሩ።',
    nova_fund_p9_action: 'በዚህ ሳምንት በተማሩት ነገር ላይ ተመስርተው የሚያደርጉትን አንድ ልዩ ለውጥ ይጻፉ።',
waiter_report: 'የአስተናጋጅ ሪፖርት',
    // ===== REVENUE PAGES =====
    nova_rev_p1_title: 'የሬስቶራንት ገቢን መረዳት',
    nova_rev_p1_lesson1_title: 'ገቢ ምንድነው?',
    nova_rev_p1_lesson1: 'ገቢ ማለት ሬስቶራንትዎ ከሁሉም ሽያጭ የሚያገኘው አጠቃላይ ገንዘብ ነው — ምግብ፣ መጠጦች፣ ማድረስ እና ተጨማሪ አገልግሎቶች። ከትርፍ ጋር አንድ አይደለም።',
    nova_rev_p1_lesson2_title: 'ገቢ ከየት ይመጣል',
    nova_rev_p1_lesson2: 'በቦታ መመገብ፣ መውሰድ፣ ማድረስ፣ ካተሪንግ እና ዝግጅቶች። እያንዳንዱ ቻናል የተለያየ ህዳግ አለው።',
    nova_rev_p1_example: '100 በርገሮችን በ ETB 250 ከሸጡ ይህ ETB 25,000 ገቢ ነው — ትርፍ አይደለም፣ ምክንያቱም የንጥረ ነገሮች፣ የሰው ኃይል እና የአስተዳደር ወጪን መቀነስ አለብዎ።',
    nova_rev_p1_lesson3_title: 'ቀላሉ ቀመር',
    nova_rev_p1_lesson3: 'ገቢ = ትዕዛዞች × አማካኝ የትዕዛዝ ዋጋ። ሁለቱም ቁጥሮች እኩል አስፈላጊ ናቸው።',
    nova_rev_p1_insight: 'የሳምንት ገቢዎ ETB {week} ነው በአማካኝ ETB {aov} በ {orders} ትዕዛዞች። በእያንዳንዱ ትዕዛዝ ላይ ETB 50 ብቻ ቢጨምሩ በሳምንት ETB {extra} ይጨምራል።',
    nova_rev_p1_action: 'አማካኝ የትዕዛዝ ዋጋዎን (AOV) በማሳደግ ላይ ያተኩሩ። ትንሽ ጭማሪ ትልቅ ተጽእኖ አለው።',
    working_days: 'የስራ ቀናት',
    calculating: 'በማስላት ላይ...',
    calculate_payroll: 'ደሞዝ አስላ',
    export_csv: 'CSV ወደ ውጭ ላክ',
    simple_payment_title: 'ቀላል ክፍያ',
    pay_equals: 'ክፍያ',
    only_days_worked: 'የተሰሩ ቀናት ብቻ ይቆጠራሉ። ለቀሩ ቀናት ክፍያ የለም።',
    total_staff: 'ጠቅላላ ሰራተኞች',
    total_payroll: 'ጠቅላላ ደሞዝ',
    total_present_days: 'ጠቅላላ የተገኙ ቀናት',
    staff_name: 'የሰራተኛ ስም',
    
    present_days: 'የተገኙ ቀናት',
    absent_days: 'የቀሩ ቀናት',
    total_pay: 'ጠቅላላ ክፍያ',
    view: 'ተመልከት',
    no_staff_found: 'ምንም ሰራተኛ አልተገኘም',
    add_staff_and_calculate: 'ሰራተኞችን ይጨምሩ እና ደሞዝ ያስሉ',
    unknown_staff: 'ያልታወቀ ሰራተኛ',
    unknown_role: 'ያልታወቀ ሚና',
    attendance_details: 'የመገኘት ዝርዝሮች',
    checkin_records: 'የመግቢያ ምዝገባዎች',
    days: 'ቀናት',
    nova_rev_p2_title: 'ሶስቱ የገቢ ፍሰቶች',
    nova_rev_p2_lesson_title: 'ምግብ፣ መጠጦች እና ማድረስ',
    nova_rev_p2_lesson: 'ብዙ ሬስቶራንቶች 60-70% ከምግብ፣ 20-30% ከመጠጦች እና 10-20% ከማድረስ ያገኛሉ። መጠጦች ከፍተኛው ህዳግ አላቸው።',
    nova_rev_p2_example: 'በሳምንት ETB 100,000 የሚያገኝ ሬስቶራንት ከምግብ ETB 70,000፣ ከመጠጦች ETB 20,000 እና ከማድረስ ETB 10,000 ሊያገኝ ይችላል።',
    nova_rev_p2_action: 'መጠጦችን በጣም ያስተዋውቁ። እያንዳንዱ ምግብ ከመጠጥ ጋር መምጣት አለበት።',

    nova_rev_p3_title: 'አማካኝ የትዕዛዝ ዋጋ (AOV)',
    nova_rev_p3_lesson_title: 'በጣም አስፈላጊው ቁጥር',
    nova_rev_p3_lesson: 'AOV ማለት እያንዳንዱ ደንበኛ በአማካይ በአንድ ጉብኝት የሚያወጣው ገንዘብ ነው። ቀመሩ: ጠቅላላ ገቢ ÷ ጠቅላላ ትዕዛዞች።',
    nova_rev_p3_example: 'በርገር + ጥብስ + መጠጥ = ETB 280 በተናጠል ETB 320 ሲሆን። ደንበኛው ገንዘብ እንዳገኘ ይሰማዋል፣ ግን ሶስት እቃዎችን ሸጡ ከአንድ ይልቅ።',
    nova_rev_p3_insight: 'የአሁኑ ገቢ በደንበኛ ETB {perCustomer} ነው። አንድ መጠጥ ብቻ ቢጨምሩ ወደ ETB {withExtra} ይዘላል።',

    nova_rev_p4_title: 'የገቢ ግራፎችን ማንበብ',
    nova_rev_p4_lesson_title: 'ዳሽቦርድዎ ምን ይነግርዎታል',
    nova_rev_p4_lesson: 'ዳሽቦርድዎ ገቢን በቀን፣ በሰዓት እና በምድብ ያሳያል። ንድፎችን ለመለየት ይጠቀሙበት።',
    nova_rev_p4_insight: 'የእርስዎ በጣም የተጨናነቀ ሰዓት {hour} ነው። በዚህ ጊዜ ፈጣኖቹን ሰራተኞች ማስቀመጥዎን ያረጋግጡ።',
    nova_rev_p4_action: 'ማክሰኞ ዝግታ ከሆነ የማክሰኞ ልዩ ቅናሽ ያድርጉ። 2-5 ሰዓት ዝግታ ከሆነ Happy Hour ያሂዱ።',

    // ===== SALES PAGES =====
    nova_sales_p1_title: 'ጎብኚዎችን ወደ ገዢዎች መለወጥ',
    nova_sales_p1_lesson_title: 'የመጀመሪያው ስሜት',
    nova_sales_p1_lesson: 'ደንበኛ ከገባበት ቅጽበት ጀምሮ እያንዳንዱ ዝርዝር ይሸጣል። ሰላምታ፣ የምናሌ ንድፍ፣ መብራት እና የሰራተኞች አመለካከት ሁሉም ምን እንደሚያዙ ይነካሉ።',
    nova_sales_p1_mistake: 'በነባር ደንበኞች ስለተጠመዱ የሚገቡትን ችላ ማለት። የሚገባ እያንዳንዱ ሰው ለመሸጥ የሚጠብቅ ሽያጭ ነው።',
    nova_sales_p1_action: 'እያንዳንዱን ደንበኛ ከገባ በ30 ሰከንድ ውስጥ ሰላም ይበሉ። የሚጠብቁ ደንበኞችን ያረጋግጡ።',

    nova_sales_p2_title: 'ሽያጭን ማሳደግ',
    nova_sales_p2_lesson1_title: 'Upselling ምንድነው?',
    nova_sales_p2_lesson1: 'Upselling ማለት ደንበኛው የሚፈልገውን ትልቅ፣ የተሻለ ወይም ፕሪሚየም ስሪት መጠቆም ነው። "ትልቁን ማድረግ ይፈልጋሉ?"',
    nova_sales_p2_example1: 'ደንበኛ በርገር ያዛል። እርስዎ ይላሉ: "ለ ETB 40 ተጨማሪ ቤከን እና ቺዝ ማከል ይፈልጋሉ?" ብዙ ጊዜ አዎ ይላሉ።',
    nova_sales_p2_lesson2_title: 'Cross-Selling ምንድነው?',
    nova_sales_p2_lesson2: 'Cross-selling ማለት ተዛማጅ እቃ መጠቆም ነው። "ጥብስ ከዚህ ጋር ይፈልጋሉ?" "መጠጥ ላመጣልዎ?"',
    nova_sales_p2_example2: 'ደንበኛ ፓስታ ያዛል። ነጭ ሽንኩርት ዳቦ እና መጠጥ ይጠቁሙ። አዎ ካሉ የትዕዛዝ ዋጋ ከ ETB 180 ወደ ETB 260 ይዘላል።',
    nova_sales_p2_insight: 'AOVዎ ETB {aov} ነው። 20% ደንበኞችዎ አንድ መጠጥ ቢጨምሩ በዚህ ሳምንት ተጨማሪ ETB {extra} ያገኛሉ።',
    nova_sales_p2_action: 'ሰራተኞችን በእያንዳንዱ ትዕዛዝ ላይ አንድ upsell እና አንድ cross-sell እንዲጠቁሙ ያሰልጥኑ። ተጽእኖውን ይከታተሉ።',

    nova_sales_p3_title: 'ተቃውሞዎችን ማስተናገድ',
    nova_sales_p3_lesson1_title: 'ደንበኞች ለምን አይሉም',
    nova_sales_p3_lesson1: 'ደንበኞች ለሶስት ምክንያቶች ያመነታሉ: ዋጋ፣ እርግጠኝነት ወይም በቂ ረሃብ አለመኖር። ለምን እንደሆነ ማወቅ በደንብ ምላሽ እንዲሰጡ ያስችልዎታል።',
    nova_sales_p3_lesson2_title: 'ትክክለኛው ምላሽ',
    nova_sales_p3_lesson2: 'ፍጹም አይከራከሩ። አምኑ፣ አረጋግጡ፣ አማራጭ ያቅርቡ። "ተረድቻለሁ — ትንሹ መጠናችን ETB 180 ብቻ ነው፣ ያ ይሰራል?"',
    nova_sales_p3_example: 'ደንበኛ ስቴኩ ውድ ነው ይላል። ዋጋውን ከመከላከል ይልቅ ጥራቱን ያብራሩ: "የሣር ሜዳ ላይ ያደገ ስጋ ነው፣ በትዕዛዝ የሚበስል። ብዙ ደንበኞች በአካባቢው ምርጡ ስቴክ ነው ይላሉ።"',
    nova_sales_p3_insight: 'ምናሌዎ {count} እቃዎች አሉት። መግለጫዎችዎን በጥንቃቄ በማንበብ እና በማሻሻል ተጨማሪ ትዕዛዞችን ይለውጣሉ።',
    day_sun: 'እሑድ',
    day_mon: 'ሰኞ',
    day_tue: 'ማክሰኞ',
    day_wed: 'ረቡዕ',
    day_thu: 'ሐሙስ',
    day_fri: 'አርብ',
    day_sat: 'ቅዳሜ',
    // ===== MENU ENGINEERING PAGES =====
    nova_menu_eng_p1_title: 'የምናሌ ሳይኮሎጂ',
    nova_menu_eng_p1_lesson_title: 'ደንበኞች አያነቡም፣ ይቃኛሉ',
    nova_menu_eng_p1_lesson: 'አማካኝ ደንበኛ ምናሌን ለመመልከት 109 ሰከንድ ያሳልፋል። ስራዎ ዓይኖቻቸውን እንዲያዙ ወደሚፈልጉት እቃዎች መምራት ነው።',
    nova_menu_eng_p1_mistake: 'ያለ አሰራር 80 እቃዎችን መዘርዘር። ብዙ ምርጫዎች ደንበኞችን ያምታታሉ እና ማዘዝን ያዘገያሉ።',
    nova_menu_eng_p1_insight: 'በምናሌዎ ላይ {count} እቃዎች አሉ። ወደ 30-40 ከፍተኛ ህዳግ እቃዎች ለመቀነስ ያስቡ።',

    nova_menu_eng_p2_title: 'የምናሌ ማትሪክስ',
    nova_menu_eng_p2_lesson1_title: 'አራት ምድቦች',
    nova_menu_eng_p2_lesson1: 'እያንዳንዱ እቃ በተወዳጅነት እና በትርፍ ላይ ተመስርቶ በአራት ምድቦች ይከፈላል: ኮከቦች (ከፍተኛ ተወዳጅነት፣ ከፍተኛ ትርፍ)፣ እንቆቅልሾች (ዝቅተኛ ተወዳጅነት፣ ከፍተኛ ትርፍ)፣ ፈረሶች (ከፍተኛ ተወዳጅነት፣ ዝቅተኛ ትርፍ)፣ ውሾች (ዝቅተኛ ተወዳጅነት፣ ዝቅተኛ ትርፍ)።',
    nova_menu_eng_p2_lesson2_title: 'በእያንዳንዱ ምን ማድረግ እንዳለብዎ',
    nova_menu_eng_p2_lesson2: 'ኮከቦች: በጣም ያስተዋውቁ። እንቆቅልሾች: በምናሌ ላይ ያስተካክሉ። ፈረሶች: ዋጋ በጥቂቱ ይጨምሩ። ውሾች: ያስወግዱ ወይም እንደገና ይፍጠሩ።',
    nova_menu_eng_p2_mistake: '"ደንበኞች ሊፈልጉት ይችላሉ" በማለት ውሾችን በምናሌ ላይ ማቆየት። እያንዳንዱ የሞተ እቃ ቦታ ይወስዳል እና ገንዘብ ያስወጣል።',
    nova_menu_eng_p2_insight: 'በጣም የታዘዘው እቃዎ "{item}" ነው። በምናሌዎ ላይ በጎላ ቦታ መቀመጡን ያረጋግጡ።',
    nova_menu_eng_p2_action: 'የእርስዎን 10 ከፍተኛ እቃዎች ይዘርዝሩ እና እያንዳንዱን ኮከብ፣ እንቆቅልሽ፣ ፈረስ ወይም ውሻ ይሰይሙ። በእያንዳንዱ ላይ እርምጃ ይውሰዱ።',

    nova_menu_eng_p3_title: 'የሚሸጥ የምናሌ ንድፍ',
    nova_menu_eng_p3_lesson_title: 'አቀማመጥ፣ ቀለሞች እና ቃላት',
    nova_menu_eng_p3_lesson: 'እቃዎች በገጹ ላይ የሚቀመጡበት ቦታ፣ የሚጠቀሙባቸው ቀለሞች እና ምግቦችን የሚገልጹበት መንገድ ሁሉም ደንበኞች ምን እንደሚያዙ ይለውጣሉ።',
    nova_menu_eng_p3_mistake: 'በእያንዳንዱ ዋጋ አጠገብ የገንዘብ ምልክቶችን (ETB) መጠቀም። ጥናቶች እንደሚያሳዩት እነሱን ማስወገድ ወጪን በ8% ድረስ ይጨምራል።',

    // ===== SMART PRICING PAGES =====
    nova_smart_pricing_p1_title: 'የዋጋ አወጣጥ መሰረታዊ ነገሮች',
    nova_smart_pricing_p1_lesson1_title: 'ወጪ ላይ የተመሰረተ እና በዋጋ ላይ የተመሰረተ',
    nova_smart_pricing_p1_lesson1: 'ወጪ ላይ የተመሰረተ ዋጋ: ወጪ × 3። በዋጋ ላይ የተመሰረተ: ደንበኛው ለመክፈል ፈቃደኛ የሆነው። ምርጥ ሬስቶራንቶች ሁለቱንም ይጠቀማሉ።',
    nova_smart_pricing_p1_example: 'ለማዘጋጀት ETB 80 የሚያስወጣ ምግብ: ወጪ ላይ የተመሰረተ = ETB 240። ግን ደንበኞች በደስታ ETB 320 ከከፈሉ በ 320 ዋጋ ያስቀምጡ።',
    nova_smart_pricing_p1_lesson2_title: 'የ3x ህግ',
    nova_smart_pricing_p1_lesson2: 'አጠቃላይ መመሪያ: እያንዳንዱን ምግብ ቢያንስ 3 እጥፍ የንጥረ ነገር ወጪ ዋጋ ያስቀምጡ። ከዚያ ያነሰ ከሆነ የሰው ኃይል እና የአስተዳደር ወጪን ላይሸፍኑ ይችላሉ።',

    nova_smart_pricing_p2_title: 'ሳይኮሎጂካል ዋጋ',
    nova_smart_pricing_p2_lesson_title: 'ETB 299 ለምን ETB 300ን ያሸንፋል',
    nova_smart_pricing_p2_lesson: 'ደንበኞች ETB 299ን ከ ETB 300 በጣም ይቀላል ብለው ያስባሉ። ይህ charm pricing ይባላል እና ይሰራል።',
    nova_smart_pricing_p2_mistake: 'ዋጋዎችን ወደ ሙሉ ቁጥሮች ማጠጋጋት። ሁልጊዜ .99፣ .95 ወይም .90 መጨረሻዎችን ይጠቀሙ።',
    nova_smart_pricing_p2_example: 'በርገር በ ETB 300 ምትክ ETB 299። በወር 1000 ትዕዛዞች ላይ ይህ በአመለካከት ትንሽ ልዩነት ነው ግን በመጠን ትልቅ ነው።',
    nova_smart_pricing_p2_action: 'የእርስዎን 10 ከፍተኛ እቃዎች charm pricing በመጠቀም እንደገና ዋጋ ያስቀምጡ። ለ30 ቀናት የትዕዛዝ መጠን ይከታተሉ።',

    nova_smart_pricing_p3_title: 'የዋጋ መልህቅ',
    nova_smart_pricing_p3_lesson1_title: 'የዲኮይ ተጽእኖ',
    nova_smart_pricing_p3_lesson1: 'ከፍተኛ ዋጋ ያለውን እቃ ተመሳሳይ ግን ዝቅተኛ ዋጋ ካለው እቃ አጠገብ ያስቀምጡ። ከፍተኛው ዋጋ ዝቅተኛውን እንደ ቅናሽ ያሳያል።',
    nova_smart_pricing_p3_lesson2_title: 'የምናሌ ቅደም ተከተል አስፈላጊ ነው',
    nova_smart_pricing_p3_lesson2: 'በእያንዳንዱ የምናሌ ክፍል ውስጥ ከፍተኛ ህዳግ ያላቸውን እቃዎች መጀመሪያ እና መጨረሻ ያስቀምጡ። መካከለኛዎቹ ያነሰ ትኩረት ያገኛሉ።',
    nova_smart_pricing_p3_example: 'ምናሌው ይዘረዝራል: ስቴክ ETB 850፣ ዶሮ ETB 480፣ ፓስታ ETB 320። ስቴኩ ዶሮውን ተመጣጣኝ ያሳያል።',
    nova_smart_pricing_p3_insight: 'የአሁኑ AOV ETB {aov} ነው። መልህቅ እና charm pricing ተግብረው ደንበኞችን ሳያጡ በ10-15% ያሳድጉት።',
    
    
    
    
    
    
    
    
    
    
    
    
    
    total_staff_label: 'ጠቅላላ',
    present_label: 'ተገኝቷል',
    absent_label: 'አልተገኘም',
    
        // ===== NOVA GUIDE (AM) =====
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    

    // ===== CHAPTER 1 =====
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    

    // ===== CHAPTER 2 =====
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    

    // ===== CHAPTER 3 =====
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    

    // ===== CHAPTER 4 =====
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    

    // ===== CHAPTER 5 =====
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    
    // ===== VISUAL LABELS =====
    nova_customers_label: 'ደንበኞች',
    nova_avg_order_label: 'አማካኝ ትዕዛዝ',
    nova_revenue_label: 'ገቢ',
    nova_food_cost: 'የምግብ ወጪ',
    nova_labor: 'የሰው ኃይል',
    nova_expenses: 'ወጪዎች',
    nova_promote: 'ያስተዋውቁ',
    nova_adjust_price: 'ዋጋ ያስተካክሉ',
    nova_promote_more: 'ተጨማሪ ያስተዋውቁ',
    nova_consider_remove: 'ለማስወገድ ያስቡ',
    nova_high_popularity: 'ከፍተኛ ተወዳጅነት',
    nova_low_popularity: 'ዝቅተኛ ተወዳጅነት',
    nova_high_profit: 'ከፍተኛ ትርፍ',
    nova_low_profit: 'ዝቅተኛ ትርፍ',
    nova_restock_now: 'አሁን ያስቀምጡ',
    nova_order_soon: 'በቅርቡ ያዙ',
    nova_good: 'ጥሩ',
    nova_faster_service: 'ፈጣን አገልግሎት',
    nova_better_accuracy: 'የተሻለ የትዕዛዝ ትክክለኛነት',
    nova_cleaner_tables: 'ንጹህ ጠረጴዛዎች',
    nova_friendlier: 'የተሻለ ግንኙነት',
    nova_percent_target: '% ወርሃዊ የቆሻሻ ቅነሳ ግብ',

    // ===== NOVA GUIDE UI LABELS (AM) =====
    ng_brand: 'ኖቫ መመሪያ',
    ng_title: 'ኖቫ መመሪያ',
    ng_subtitle: 'የሬስቶራንት አስተዳደር ኮርስ',
    ng_lesson: 'ትምህርት',
    ng_example: 'ምሳሌ',
    ng_mistake: 'የተለመደ ስህተት',
    ng_action: 'ምን ማድረግ አለብዎ',
    ng_nova_insight: 'የኖቫ ግንዛቤ',
    ng_close: 'ዝጋ',
    ng_previous: 'ቀዳሚ',
    ng_next: 'ቀጣይ',
    ng_finish: 'ጨርስ',
    ng_start_reading: 'ማንበብ ይጀምሩ',
    ng_back_library: 'ወደ ቤተ-መጽሐፍት ተመለስ',
    ng_chapter: 'ምዕራፍ',
    ng_of: 'ከ',
    ng_chapters: 'ምዕራፎች',
    ng_orders: 'ትዕዛዞች',
    ng_avg_order: 'አማካኝ ትዕዛዝ',
    ng_revenue: 'ገቢ',
    ng_what_if_aov: 'አማካኝ ትዕዛዝ ከ ETB ቢሆን',
    ng_additional_revenue: 'ተጨማሪ ገቢ',
    ng_food: 'ምግብ',
    ng_drinks: 'መጠጦች',
    ng_delivery: 'ማድረስ',
    ng_burger: 'በርገር',
    ng_steak: 'ስቴክ',
    ng_pasta: 'ፓስታ',
    ng_salad: 'ሰላጣ',
    ng_star: 'ኮከብ',
    ng_puzzle: 'እንቆቅልሽ',
    ng_plowhorse: 'ፈረስ',
    ng_dog: 'ውሻ',
    ng_food_costs: 'የምግብ ወጪዎች',
    ng_labor: 'የሰው ኃይል',
    ng_rent_utilities: 'ኪራይ/መገልገያዎች',
    ng_other_expenses: 'ሌሎች ወጪዎች',
    ng_profit: 'ትርፍ',

    ng_ch1_title: 'የሬስቶራንት ባለቤት መሰረታዊ ነገሮች',
    ng_ch1_sub: 'መሰረታዊ ነገሮችን ይወቁ',
    ng_ch1_desc: 'ትርፋማ ንግድ ለማስተዳደር እያንዳንዱ የሬስቶራንት ባለቤት ማወቅ ያለበት 9 መሰረታዊ ነገሮች።',
    ng_ch1_p1_title: 'ቁጥሮችዎን ይወቁ',
    ng_ch1_p1_l_title: 'የማይለኩትን ማሻሻል አይችሉም',
    ng_ch1_p1_l_body: 'እያንዳንዱ ስኬታማ የሬስቶራንት ባለቤት እነዚህን ቁጥሮች በልቡ ያውቃል: ዕለታዊ ገቢ፣ ሳምንታዊ ገቢ፣ አማካኝ የትዕዛዝ ዋጋ፣ የምግብ ወጪ %፣ የሰው ኃይል ወጪ % እና የትርፍ ህዳግ። አሁን እነዚህን ቁጥሮች መግለጽ ካልቻሉ ይህ የመጀመሪያ ቅድሚያዎ ነው።',
    ng_ch1_p1_mistake: 'ብዙ ባለቤቶች በባንክ ሂሳብ ውስጥ ያለውን ጠቅላላ ገቢ ብቻ ይመለከታሉ። የምግብ ወጪ %፣ የሰው ኃይል ወጪ % ወይም የትርፍ ህዳግ አይከታተሉም። ወጪዎች ቀስ በቀስ ሲጨምሩ ትርፍ እስኪጠፋ ድረስ አያስተውሉም።',
    ng_ch1_p1_action: 'ለ2 ሳምንታት በየቀኑ እነዚህን 5 ቁጥሮች ይጻፉ: ገቢ፣ ትዕዛዞች፣ አማካኝ የትዕዛዝ ዋጋ፣ የምግብ ወጪ %፣ የሰው ኃይል ወጪ %። ይህ የመነሻ መስመርዎን ይፈጥራል።',
    ng_ch1_p1_insight: 'ሳምንታዊ ገቢዎ ETB {week} ነው በ {orders} ትዕዛዞች። የዛሬን ገቢ በየቀኑ ለ2 ሳምንታት በመከታተል ይጀምሩ።',
    ng_ch1_p2_title: 'ደንበኞችዎን ይወቁ',
    ng_ch1_p2_l_title: 'ደንበኞችዎ "ሁሉም ሰው" አይደሉም',
    ng_ch1_p2_l_body: 'ጥሩ ሬስቶራንቶች ደንበኛቸው ማን እንደሆነ በትክክል ያውቃሉ። ቤተሰቦች ናቸው? ወጣት ባለሙያዎች? ተማሪዎች? እያንዳንዱ ቡድን የተለያዩ ነገሮችን ይፈልጋል — ዋጋ፣ ፍጥነት፣ ጥራት ወይም አየር። አራቱንም በአንድ ጊዜ ማገልገል አይችሉም።',
    ng_ch1_p2_mistake: 'ሁሉንም ሰው ለማስደሰት መሞከር ግልጽ ያልሆነ ማንነት ያመጣል። ደንበኞች ሬስቶራንትዎ ምን እንደሚወክል ይምታታሉ።',
    ng_ch1_p2_action: '10 ደንበኞችን ሬስቶራንትዎን ለምን እንደመረጡ ይጠይቁ። ትክክለኛ ቃላቶቻቸውን ይጻፉ። እውነተኛ ማንነትዎን ያገኛሉ።',
    ng_ch1_p3_title: 'ምናሌዎን ይወቁ',
    ng_ch1_p3_l_title: 'እያንዳንዱ እቃ ቦታውን ማግኘት አለበት',
    ng_ch1_p3_l_body: 'በምናሌዎ ላይ ያለ እያንዳንዱ እቃ በደንብ አይሸጥም። አንዳንዶቹ ኮከቦች ናቸው፣ አንዳንዶቹ ውሾች። ትርፋማ ምናሌ ረጅሙ አይደለም — እያንዳንዱ እቃ ዓላማ ያለው ነው።',
    ng_ch1_p3_insight: 'በአሁኑ ጊዜ {count} እቃዎች አሉዎት። ከ25 በላይ ከሆነ ዝቅተኛ አፈጻጸም ያላቸውን ለማስወገድ ያስቡ።',
    ng_ch1_p4_title: 'ወጪዎችዎን ይወቁ',
    ng_ch1_p4_l_title: 'እያንዳንዱ ምግብ ሙሉ ወጪ አለው፣ ንጥረ ነገሮች ብቻ አይደሉም',
    ng_ch1_p4_l_body: 'ምግብ ዋጋ ሲያስቀምጡ ማካተት አለብዎ: የንጥረ ነገር ወጪ፣ የክፍልፋይ የሰው ኃይል፣ ማሸጊያ እና የአስተዳደር ወጪ። 40% የንጥረ ነገር ወጪ ግን 15% የሰው ኃይል ወጪ ያለው ምግብ እንደሚመስለው ትርፋማ አይደለም።',
    ng_ch1_p4_example: 'በ ETB 200 የተያዘ በርገር:\n• ንጥረ ነገሮች: ETB 70\n• የሰው ኃይል: ETB 25\n• ማሸጊያ: ETB 10\n• የአስተዳደር ወጪ: ETB 30\nጠቅላላ ወጪ = ETB 135\nእውነተኛ ትርፍ = ETB 65 (32.5%)',
    ng_ch1_p5_title: 'ሰራተኞችዎን ይወቁ',
    ng_ch1_p5_l_title: 'ሰራተኞችዎ የስራ ሞተርዎ ናቸው',
    ng_ch1_p5_l_body: 'አማካኝ ምግብ እና ጥሩ ሰራተኞች ያሉት ሬስቶራንት ጥሩ ምግብ እና አማካኝ ሰራተኞች ካለው ያሸንፋል። በስልጠና ላይ ኢንቨስት ያድርጉ፣ በፍትሃዊነት ይያዙዋቸው፣ ንግድዎን ይሸከማሉ።',
    ng_ch1_p5_insight: '{count} ሰራተኞች አሉዎት። ዕለታዊ 5 ደቂቃ ስብሰባ ግንኙነትን በ40% ያሻሽላል።',
    ng_ch1_p6_title: 'እቃዎችዎን ይወቁ',
    ng_ch1_p6_l_title: 'እቃ በመደርደሪያ ላይ ያለ ገንዘብ ነው',
    ng_ch1_p6_l_body: 'የሚገዙት እያንዳንዱ ኪሎ ሩዝ እና ሊትር ዘይት ገና ወደ ገቢ ያልተቀየረ ገንዘብ ነው። ብዙ እቃ ገንዘብ ያጠራቅማል። ጥቂት የክምችት እጥረት ያመጣል። ሚዛን ግብ ነው።',
    ng_ch1_p6_insight: '{count} የእቃ እቃዎች አሉዎት። {low} ከገደባቸው በታች ናቸው።',
    ng_ch1_p7_title: 'የተጨናነቁ ጊዜዎችዎን ይወቁ',
    ng_ch1_p7_l_title: 'ገቢ በሳምንቱ ውስጥ እኩል አይደለም',
    ng_ch1_p7_l_body: 'አንዳንድ ሰዓቶች እና ቀናት የተጨናነቁ ናቸው፣ ሌሎች ዝግታ ናቸው። ንድፉን ማወቅ ሰራተኞችን በትክክል ለመመደብ፣ ምግብ ለማዘጋጀት እና ማስተዋወቂያዎችን በትክክለኛው ጊዜ ለማካሄድ ያስችልዎታል።',
    ng_ch1_p7_insight: 'የእርስዎ በጣም የተጨናነቀ ሰዓት {hour} ነው። በዚያን ጊዜ ፈጣኖቹን ሰራተኞች ያስቀምጡ።',
    ng_ch1_p8_title: 'እውነተኛ ግብረመልስ ያዳምጡ',
    ng_ch1_p8_l_title: 'ግብረመልስ በጣም ርካሽ አማካሪዎ ነው',
    ng_ch1_p8_l_body: 'እያንዳንዱ ቅሬታ ማስጠንቀቂያ ነው። እያንዳንዱ ምስጋና በምን ላይ እጥፍ ማድረግ እንዳለብዎ ፍንጭ ነው። ግብረመልስን በጥንቃቄ ያንብቡ — በተለይ ዝቅተኛ ደረጃዎችን።',
    ng_ch1_p8_insight: 'አማካኝ ደረጃ: {rating}★። ለሁሉም ግምገማዎች በ24 ሰዓት ውስጥ ምላሽ ይስጡ።',
    ng_ch1_p9_title: 'በውሂብ ተጠቅመው ውሳኔ ያድርጉ',
    ng_ch1_p9_l_title: 'የሆድ ስሜት በቂ አይደለም',
    ng_ch1_p9_l_body: 'እያንዳንዱ ትልቅ ውሳኔ — መቅጠር፣ መስፋፋት፣ ምናሌ መቀየር — በውሂብ መደገፍ አለበት። ዳሽቦርድዎ ለዚህ ዓላማ አለ። ይጠቀሙበት።',
    ng_ch1_p9_action: 'በሳምንት አንድ ጊዜ ዳሽቦርድዎን ለመገምገም 20 ደቂቃ ያሳልፉ። 1 ግንዛቤ እና 1 እርምጃ ይጻፉ።',
    add_item: 'እቃ ጨምር',
        table_qr_codes: 'የጠረጴዛ QR ኮዶች',
    click_to_generate_qr: 'QR ለማመንጨት ይጫኑ',
    no_tables_configured_add_first: 'ምንም ጠረጴዛዎች አልተዋቀሩም። መጀመሪያ ጠረጴዛዎችን ይጨምሩ።',
    individual_waiter_qr: 'የግለሰብ አስተናጋጅ QR',
    ng_ch2_title: 'የሬስቶራንት ገቢን በደንብ መማር',
    ng_ch2_sub: 'የላይኛውን መስመር ይረዱ',
    ng_ch2_desc: 'ገቢ በእውነት ምን ማለት እንደሆነ፣ እንዴት እንደሚለካ እና ከየትኛውም ስኬታማ ሬስቶራንት ጀርባ ያለው ቀመር።',
    ng_ch2_p1_title: 'ገቢ በእውነት ምን ማለት እንደሆነ',
    ng_ch2_p1_l1_title: 'ገቢ ትርፍ አይደለም',
    ng_ch2_p1_l1_body: 'ገቢ ማለት ምግብ፣ መጠጦች፣ ማድረስ፣ መውሰድ እና ሌሎች አገልግሎቶችን በመሸጥ የተፈጠረ ጠቅላላ ገንዘብ ነው — ወጪዎች ከመቀነሳቸው በፊት። አንድ ሬስቶራንት ከፍተኛ ገቢ ሊኖረው እና አሁንም ገንዘብ ማጣት ይችላል። ለዚህም ነው ገቢ ብቻውን መታየት የሌለበት።',
    ng_ch2_p1_l2_title: 'ገቢን ለመመልከት 8 መንገዶች',
    ng_ch2_p1_l2_body: '• ዕለታዊ ገቢ\n• ሳምንታዊ ገቢ\n• ወርሃዊ ገቢ\n• ገቢ በትዕዛዝ\n• ገቢ በደንበኛ\n• ገቢ በምግብ ምድብ\n• ገቢ በሽያጭ ቻናል\n• ገቢ በቀኑ ሰዓት',
    ng_ch2_p1_example: 'ገቢ = የትዕዛዞች ብዛት × አማካኝ የትዕዛዝ ዋጋ\n\n100 ትዕዛዞች × ETB 250 = ETB 25,000',
    ng_ch2_p1_l3_title: 'የማባዣ ተጽእኖ',
    ng_ch2_p1_l3_body: 'ሬስቶራንቱ አንድ አዲስ ደንበኛ ሳይጨምር አማካኝ ትዕዛዙን ከ ETB 250 ወደ ETB 300 ቢጨምር:\n100 × ETB 300 = ETB 30,000\n\nይህ ከተመሳሳይ 100 ትዕዛዞች ETB 5,000 ተጨማሪ ገቢ ነው።',
    ng_ch2_p1_insight: 'የአሁኑ ሳምንታዊ ገቢዎ: ETB {week}። AOVዎ: ETB {aov}። AOVን በ ETB 50 በ {orders} ትዕዛዞች ላይ ማሳደግ = +ETB {extra} ተጨማሪ ገቢ።',
    ng_ch2_p1_action: '"ስንት ገንዘብ አገኘሁ?" ብቻ አይጠይቁ። ይጠይቁ: "ገቢዬ ከየት መጣ፣ የትኞቹ ደንበኞች አመጡት፣ የትኞቹ ምርቶች እና መቼ?"',
    ng_ch2_p2_title: 'ገቢዎ ከየት እንደሚመጣ',
    ng_ch2_p2_l_title: 'ገቢ አንድ ፍሰት አይደለም',
    ng_ch2_p2_l_body: 'ብዙ ሬስቶራንቶች ከምግብ፣ ከመጠጦች እና ከማድረስ ያገኛሉ። ግን ድብልቁ አስፈላጊ ነው። መጠጦች በተለምዶ 75-80% ህዳግ አላቸው። ምግብ 60-70% አለው። ማድረስ ከክፍያ በኋላ 50-60% አለው። 50% የመጠጥ ሽያጭ ያለው ሬስቶራንት 10% ካለው የበለጠ ትርፋማ ነው — በተመሳሳይ ጠቅላላ ገቢም ቢሆን።',
    ng_ch2_p2_example: 'ሬስቶራንት ሀ: 100% የምግብ ሽያጭ\nሬስቶራንት ለ: 70% ምግብ፣ 30% መጠጦች\n\nተመሳሳይ ገቢ ETB 100,000\nየሬስቶራንት ሀ ትርፍ: ~ETB 30,000\nየሬስቶራንት ለ ትርፍ: ~ETB 35,000\n\nመጠጦች በጸጥታ ወደ ትርፍዎ 15-20% ይጨምራሉ።',
    ng_ch2_p2_action: 'ሰራተኞችን በእያንዳንዱ ትዕዛዝ መጠጥ እንዲጠቁሙ ያሰልጥኑ። ቀላል "ከዚህ ጋር ጁስ ይፈልጋሉ?" የመጠጥ ሽያጭን በ30% ሊጨምር ይችላል።',
    ng_ch2_p3_title: 'ገቢ በደንበኛ መረዳት',
    ng_ch2_p3_l_title: 'ሁሉም ደንበኞች እኩል አያወጡም',
    ng_ch2_p3_l_body: 'አንድ ጥንዶች ETB 600 ሊያወጡ ይችላሉ። አንድ ተማሪ ETB 100 ሊያወጣ ይችላል። አማካዩ ነው አስፈላጊው። በየሳምንቱ ይከታተሉት እና አዝማሚያውን ይመልከቱ።',
    ng_ch2_p3_example: 'ገቢ ETB 25,000 / 100 ደንበኞች = ETB 250 በደንበኛ\n\nመጠጦችን እና ጣፋጮችን በመሸጥ ወደ ETB 280 ካሳደጉ:\n100 × ETB 280 = ETB 28,000\n\n+ETB 3,000 ገቢ ከተመሳሳይ ደንበኞች።',
    ng_ch2_p3_insight: 'ገቢዎ በደንበኛ ETB {perCustomer} ነው። በደንበኛ አንድ ETB 30 እቃ ይጨምሩ = ETB {withExtra} በደንበኛ።',
    ng_ch2_p4_title: 'ገቢ በቀኑ ሰዓት',
    ng_ch2_p4_l_title: 'ገቢዎ ምት አለው',
    ng_ch2_p4_l_body: 'እያንዳንዱ ሬስቶራንት ከፍተኛ ሰዓቶች እና የሞቱ ሰዓቶች አሉት። ይህን ምት መረዳት ሰራተኞችን መርሐግብር ማድረግ፣ ንጥረ ነገሮችን ማዘጋጀት እና በእውነት የሚሰሩ ማስተዋወቂያዎችን ማካሄድ ነው።',
    ng_ch2_p4_insight: 'የእርስዎ በጣም የተጨናነቀ ሰዓት: {hour}። ዝቅተኛ ሰዓቶችዎ ዒላማ ያላቸው ማስተዋወቂያዎች ያስፈልጋቸዋል።',
    ng_ch2_p4_action: 'ለአንድ ሳምንት በየሰዓቱ ገቢዎን ይጻፉ። ከፍተኛዎቹን 3 ሰዓቶች እና ዝቅተኛዎቹን 3 ሰዓቶች ይለዩ። የመጀመሪያ ማስተዋወቂያዎን በዝቅተኛ 3 ላይ ያተኩሩ።',
    
    
    
    ng_ch3_title: 'ሽያጭን መጨመር',
    ng_ch3_sub: 'ለማደግ ሁለት መንገዶች',
    ng_ch3_desc: 'ከእድገት ጀርባ ያለው ሂሳብ — እና የትዕዛዝ ዋጋን መጨመር ከአዲስ ደንበኞች ማግኘት ለምን ብዙ ጊዜ ፈጣን እንደሆነ።',
    ng_ch3_p1_title: 'ተጨማሪ ደንበኞች vs ተጨማሪ ዋጋ',
    ng_ch3_p1_l_title: 'ገቢን ለማሳደግ ሁለት መንገዶች ብቻ ናቸው',
    ng_ch3_p1_l_body: '1. ተጨማሪ ደንበኞች ማግኘት\n2. እያንዳንዱ ደንበኛ የሚያወጣውን መጨመር\n\nብዙ ባለቤቶች በ#1 ላይ ብቻ ያተኩራሉ። ግን #2 በተለምዶ ርካሽ፣ ፈጣን እና አስተማማኝ ነው። በቀን 50 አዲስ ደንበኞች ማግኘት ማስታወቂያ፣ የአፍ ቃል እና ዕድል ይፈልጋል። አማካኝ የትዕዛዝ ዋጋን መጨመር የሰራተኛ ስልጠና እና የምናሌ ንድፍ ብቻ ይፈልጋል።',
    ng_ch3_p1_mistake: 'ባለቤቶች አዲስ ደንበኞችን ለማምጣት በማስታወቂያ ላይ ገንዘብ ያወጣሉ — ግን ተሞክሮው እነሱን ለማቆየት በቂ ስላልሆነ ከ2 ሳምንታት በኋላ ያጣሉ።',
    ng_ch3_p1_action: 'በማስታወቂያ ላይ ገንዘብ ከማውጣትዎ በፊት ይጠይቁ: "ዛሬ 10 ተጨማሪ ደንበኞች ቢመጡ ተጨማሪ እንዲያወጡ ማድረግ እንችላለን?"',
    ng_ch3_p2_title: 'አማካኝ የትዕዛዝ ዋጋን መጨመር',
    ng_ch3_p2_l1_title: 'የትዕዛዝ ዋጋን ለመጨመር 7 የተረጋገጡ መንገዶች',
    ng_ch3_p2_l1_body: '1. ተጨማሪዎች (ተጨማሪ ቺዝ፣ ሶስ፣ ጎኖች)\n2. መጠጦች (በተለምዶ 80% ህዳግ)\n3. የጎን ምግቦች (ጥብስ፣ ሰላጣ)\n4. ጣፋጮች (ከፍተኛ ህዳግ፣ ቀላል ሽያጭ)\n5. የምግብ ጥምሮች (በትንሽ ቅናሽ ጥቅል)\n6. ፕሪሚየም ስሪቶች (ትልቅ ክፍል፣ የተሻሉ ንጥረ ነገሮች)\n7. የቤተሰብ ጥቅሎች (ትላልቅ ትዕዛዞች)',
    ng_ch3_p2_example1: 'ደንበኛ ያዛል:\nፓስታ — ETB 180\n\nሬስቶራንቱ ይጠቁማል:\nፓስታ + ጁስ — ETB 230\n\nደንበኛው ETB 50 ተጨማሪ ያወጣል።',
    ng_ch3_p2_l2_title: 'የሽያጭ ማሳደግ ወርቃማ ህግ',
    ng_ch3_p2_l2_body: 'ለደንበኛው ጠቃሚ የሆነ ነገር ይጠቁሙ። አላስፈላጊ ምርቶችን አይጫኑ። ሰራተኞችዎ በኃይል ወይም በማይመች ሁኔታ ነገሮችን ከጠቆሙ ደንበኞች እንደተጭበረበሩ ይሰማቸዋል እና ሬስቶራንቱን ማመን ያቆማሉ።',
    ng_ch3_p2_example2: 'ጥሩ: "ከፓስታዎ ጋር የማንጎ ጁስ ማከል ይፈልጋሉ? በጣም ጥሩ አብረው ይሄዳሉ።"\n\nመጥፎ: "ጁስ ማከል ይፈልጋሉ? ETB 50 ብቻ ተጨማሪ ነው።"',
    ng_ch3_p2_insight: 'AOVዎ ETB {aov} ነው። 20% ደንበኞች ETB 50 መጠጥ ቢጨምሩ ሳምንታዊ ገቢ በ ETB {extra} ይጨምራል።',
    ng_ch3_p2_action: 'ከፍተኛ 3 ሽያጭ ያላቸውን እቃዎችዎን ይምረጡ። ለእያንዳንዱ ሰራተኞችዎ የሚናገሩት አንድ ተጨማሪ ሃሳብ ይጻፉ። በዚህ ሳምንት ይለማመዱት።',
    ng_ch3_p3_title: 'ተደጋጋሚ ደንበኞችን መጨመር',
    ng_ch3_p3_l1_title: 'ታማኝነት ከማግኘት ያሸንፋል',
    ng_ch3_p3_l1_body: 'አንድ ሬስቶራንት ሁልጊዜ አዲስ ደንበኞች በማግኘት አይጠነክርም። ደንበኞች ሲመለሱ ነው የሚጠነክረው። በወር 3 ጊዜ የሚጎበኝ ደንበኛ በዓመት 36 ጉብኝቶች ዋጋ አለው። አንድ ጊዜ ደንበኛ 1 ዋጋ አለው።',
    ng_ch3_p3_l2_title: 'የተደጋጋሚ ደንበኞች 8 ምሰሶዎች',
    ng_ch3_p3_l2_body: '1. ወጥ የምግብ ጥራት\n2. ወጥ አገልግሎት\n3. የደንበኛ ግብረመልስ ማዳመጥ\n4. የታማኝነት ፕሮግራሞች\n5. የግል ቅናሾች\n6. አስተማማኝ ማዘዝ (ያለ ክምችት እጥረት)\n7. ፈጣን አገልግሎት\n8. ንጹህ አካባቢ',
    ng_ch3_p3_example: '10 አዲስ ደንበኞች በቀን (1-ጊዜ): 10 ጉብኝቶች\n10 ተደጋጋሚ ደንበኞች በቀን (በወር 3 ጊዜ): 30 ጉብኝቶች\n\nተመሳሳይ ትራፊክ። 3 እጥፍ ገቢ።',
    ng_ch3_p3_insight: '{count} ግምገማዎች አሉዎት። ግምገማ የሚተው ደንበኛ ለመመለስ 2 እጥፍ ዕድል አለው። ሁልጊዜ ምላሽ ይስጡ።',
    // ============ ALL PAGES (AM) ============
    // Staff
    staff_title: 'ሰራተኞች',
    add_staff: 'ሰራተኛ ጨምር',
    force_load_staff: 'ሰራተኞችን ጫን',
    add_sample_staff: 'ናሙና ሰራተኛ ጨምር',
    delete_all_staff: 'ሁሉንም ሰራተኞች ሰርዝ',
    name: 'ስም',
    role_header: 'ሚና',
    daily_rate: 'ዕለታዊ ደሞዝ',
    monthly: 'ወርሃዊ',
    status_header: 'ሁኔታ',
    actions_header: 'ተግባራት',
    present: 'ተገኝቷል',
    absent: 'አልተገኘም',
    total_label: 'ጠቅላላ',
    staff_daily_note: 'ዕለታዊ ደሞዝ × የተገኙበት ቀናት = ክፍያ',

    // Menu
    category: 'ምድብ',
    description: 'መግለጫ',
    uncategorized: 'ያልተመደበ',
    items: 'እቃዎች',
    showing: 'በማሳየት ላይ',
    categories: 'ምድቦች',
    search_menu_items: 'የምናሌ እቃዎችን ይፈልጉ...',
    live_to_customer_menu: 'ለደንበኛ ምናሌ ቀጥታ',
    menu_items_count: 'እቃዎች',

    // Kitchen
    kitchen_orders: 'የኩሽና ትዕዛዞች',
    all_orders_completed: 'ሁሉም ትዕዛዞች ተጠናቅቀዋል! 🎉',

    // Restaurant badge
    restaurant: 'ሬስቶራንት',
    restaurant_badge: 'ሬስቶራንት',

    // Tables
    tables_title: 'ጠረጴዛዎች',
    add_table: 'ጠረጴዛ ጨምር',
    capacity: 'አቅም',
    available: 'ክፍት',
    occupied: 'ተይዟል',
    reserved: 'የተያዘ',
    table_number: 'የጠረጴዛ ቁጥር',
    call_waiter: 'አስተናጋጅ ጥራ',

    // Customers
    customers_title: 'ደንበኞች',
    total_orders: 'ጠቅላላ ትዕዛዞች',
    reviews: 'ግምገማዎች',
    avg: 'አማካኝ',

    // Marketing
    marketing_title: 'የግብይት ዘመቻዎች',
    create_campaign: 'ዘመቻ ፍጠር',
    campaign_name: 'የዘመቻ ስም',
    discount: 'ቅናሽ',
    start_date: 'የመጀመሪያ ቀን',
    end_date: 'የመጨረሻ ቀን',
    active: 'ንቁ',
    paused: 'ቆሟል',
    pause: 'አቁም',
    activate: 'አንቃ',

    // Analytics
    analytics_title: 'የትንታኔ ዳሽቦርድ',
    total_revenue: 'ጠቅላላ ገቢ',
    top_selling: 'ከፍተኛ ሽያጭ ያላቸው እቃዎች',
    no_data_available: 'ምንም ውሂብ የለም።',

    // Inventory
    inventory_title: 'እቃዎች',
    add_inventory_item: 'የእቃ እቃ ጨምር',
    quantity: 'ብዛት',
    unit: 'አሃድ',
    threshold: 'ደረጃ',
    in_stock: 'ክምችት አለ',
    reorder: 'እንደገና አዘዝ',
    no_inventory: 'ምንም የእቃ እቃዎች የሉም',

    // Finance
    finance_title: 'የፋይናንስ አጠቃላይ እይታ',
    revenue: 'ገቢ',
    profit: 'ትርፍ',
    expenses: 'ወጪዎች',
    tax: 'ታክስ',
    refunds: 'መመለሻዎች',
    pending_orders_count: 'በመጠባበቅ ላይ ያሉ ትዕዛዞች',

    // Feedback
    feedback_title: 'የደንበኛ አስተያየት',
    loading_reviews: 'ግምገማዎችን በመጫን ላይ...',
    no_feedback: 'እስካሁን ምንም አስተያየት የለም',
    real_reviews_will_appear: 'እውነተኛ ግምገማዎች እዚህ ይታያሉ',
    delete_review: 'ግምገማ ሰርዝ',
    review_deleted: 'ግምገማ ተሰርዟል',

    // QR Management
    qr_management_title: 'QR አስተዳደር',
    entrance_qr: 'የመግቢያ QR',
    waiter_qr: 'የአስተናጋጅ QR',
    print_all_qr: 'ሁሉንም QR አትም',
    entrance_qr_code: 'የመግቢያ QR ኮድ',
    waiter_qr_code: 'የአስተናጋጅ QR ኮድ',
    link: 'አገናኝ',
    copy_link: 'አገናኝ ቅዳ',
    open: 'ክፈት',
    close: 'ዝጋ',
    qr_code: 'QR ኮድ',
    link_copied: 'አገናኝ ተቀድቷል!',

    // Attendance
    attendance_title: 'መገኘት',
    active_checkins: 'ንቁ',
    no_active_checkins: 'ምንም ንቁ የመገኛ ምዝገባዎች የሉም',
    staff_checkins_appear: 'የሰራተኞች መገኛ ምዝገባዎች እዚህ ይታያሉ',
    photo_captured: 'ፎቶ ተቀርጿል',
    check_in: 'መግቢያ',
    open_checkin: 'መግቢያ ክፈት',
    just_now: 'አሁን ብቻ',
    staff_photo: 'የሰራተኛ ፎቶ',

    // Shift Settings
    shift_settings_title: 'የስራ ፈረቃ ቅንጅቶች',
    morning_start: 'የጠዋት መጀመሪያ',
    morning_end: 'የጠዋት መጨረሻ',
    night_start: 'የምሽት መጀመሪያ',
    night_end: 'የምሽት መጨረሻ',
    edit_shifts: 'ፈረቃዎችን አስተካክል',
    save: 'አስቀምጥ',

    // Payroll
    payroll_title: 'ደሞዝ',
    est_weekly_cost: 'የሳምንት ወጪ ግምት',

    // Waiter Calls
    waiter_calls_title: 'የአስተናጋጅ ጥሪዎች',
    no_active_calls: 'ምንም ንቁ ጥሪዎች የሉም',
    waiting: 'በመጠበቅ ላይ',
    call_from_table: 'ጥሪ ከጠረጴዛ',
    call_accepted: 'ጥሪ ተቀባይነት አግኝቷል',
    accept: 'ተቀበል',
    pending: 'በመጠበቅ ላይ',
    assigned: 'ተመድቧል',
    table: 'ጠረጴዛ',
    customer_needs_assistance: 'ደንበኛ እርዳታ ይፈልጋል',
    ng_ch4_title: 'የምናሌ ምህንድስና',
    ng_ch4_sub: 'ምናሌዎ የንግድ መሳሪያ ነው',
    ng_ch4_desc: 'ሙያዊ ሬስቶራንቶች ምናሌዎቻቸውን ለመንደፍ የሚጠቀሙበት የአራት-እቃ ማዕቀፍ (ኮከብ፣ ፈረስ፣ እንቆቅልሽ፣ ውሻ)።',
    ng_ch4_p1_title: 'ምናሌዎ የንግድ መሳሪያ ነው',
    ng_ch4_p1_l_title: 'ምናሌ የምግብ ዝርዝር ብቻ አይደለም',
    ng_ch4_p1_l_body: 'በምናሌዎ ላይ ያለ እያንዳንዱ እቃ አራት ወሳኝ ቁጥሮች አሉት:\n1. የመሸጫ ዋጋ\n2. የንጥረ ነገር ወጪ\n3. ትርፍ በእቃ\n4. የሽያጭ መጠን\n\nብዙ ባለቤቶች ዋጋ እና ወጪ ብቻ ይከታተላሉ። ሌሎቹ ሁለቱ እቃው በምናሌው ላይ መሆን እንዳለበት ይወስናሉ።',
    ng_ch4_p1_mistake: 'ባለቤቶች 40-እቃ ምናሌዎችን ይይዛሉ ምክንያቱም "አንድ ደንበኛ ያንን ምግብ አንድ ቀን ሊፈልግ ይችላል።" ይህ በእንዲህ እያለ 30 እቃዎች በጭራሽ አይሸጡም እና ክምችትን ያወሳስባሉ።',
    ng_ch4_p1_insight: '{count} የምናሌ እቃዎች አሉዎት። ሙያዊ ሬስቶራንቶች በተለምዶ ከ20-30 ያተኮሩ እቃዎች ጋር በተሻለ ይሰራሉ።',
    ng_ch4_p2_title: 'ተወዳጅ vs ትርፋማ — አራቱ ምድቦች',
    ng_ch4_p2_l1_title: 'እያንዳንዱ እቃ በአንዱ አራት ሳጥኖች ውስጥ ይወድቃል',
    ng_ch4_p2_l1_body: 'ኮከቦች — ከፍተኛ ሽያጭ + ከፍተኛ ትርፍ። እነዚህን ያስተዋውቁ።\nፈረሶች — ከፍተኛ ሽያጭ + ዝቅተኛ ትርፍ። ደንበኞች ይወዷቸዋል፣ ግን ወጪዎች መሻሻል ይፈልጋሉ።\nእንቆቅልሾች — ዝቅተኛ ሽያጭ + ከፍተኛ ትርፍ። መግለጫ፣ አቀማመጥ ወይም ማስተዋወቂያ ያሻሽሉ።\nውሾች — ዝቅተኛ ሽያጭ + ዝቅተኛ ትርፍ። መቀየር ወይም ማስወገድ ያስቡ።',
    ng_ch4_p2_l2_title: 'ማትሪክሱ ለምን አስፈለገ',
    ng_ch4_p2_l2_body: '100 ትዕዛዝ ያለው በርገር በ ETB 50 ትርፍ = ETB 5,000 ጠቅላላ ትርፍ።\n30 ትዕዛዝ ያለው ስቴክ በ ETB 150 ትርፍ = ETB 4,500 ጠቅላላ ትርፍ።\n\nየሚያመነጩት ትርፍ ተመሳሳይ ነው — ግን በርገሩ 3 እጥፍ ስራ ይፈልጋል።',
    ng_ch4_p2_mistake: 'ባለቤቶች 100 የበርገር ትዕዛዞችን ያያሉ እና በርገሩ በጣም ትርፋማ እቃ ነው ብለው ያስባሉ። ሁልጊዜ አይደለም። ጠቅላላ ትርፍ አስፈላጊ ነው፣ የትዕዛዝ ብዛት አይደለም።',
    ng_ch4_p2_insight: 'ከፍተኛ ሻጭዎ: {item}። የትርፍ ህዳጉን ያረጋግጡ — ከፍተኛ መጠን ሁልጊዜ ከፍተኛ ትርፍ ማለት አይደለም።',
    ng_ch4_p2_action: 'ከፍተኛ 10 ሽያጭ ያላቸውን እቃዎችዎን ይዘርዝሩ። ትርፍ በእቃ ከእያንዳንዱ አጠገብ ይጻፉ። ኮከቦችዎን፣ ፈረሶችዎን፣ እንቆቅልሾችዎን እና ውሾችዎን ይለዩ።',
    ng_ch4_p3_title: 'የምናሌ እቃዎችን ማስወገድ (በትክክል)',
    ng_ch4_p3_l_title: 'የምናሌ እቃን በአስተማማኝ ሁኔታ እንዴት ማስወገድ እንደሚቻል',
    ng_ch4_p3_l_body: '1. ላለፉት 60 ቀናት ተወዳጅነቱን ያረጋግጡ\n2. አጠቃላይ የትርፍ አስተዋጽኦውን ያረጋግጡ\n3. ሌላ ምግብ የማይጠቀምባቸውን ንጥረ ነገሮች ይጠቀም እንደሆነ ያረጋግጡ\n4. በጸጥታ ያስወግዱት — አታስታውቁ\n5. በመጀመሪያዎቹ 2 ሳምንታት ቅሬታዎችን ያዳምጡ\n6. 3+ ደንበኞች እንዲመለስ ከጠየቁ እንደ ልዩ ምግብ ይመልሱት',
    ng_ch4_p3_mistake: 'አንድን እቃ በጣም ፈጥነው ማስወገድ። አንዳንድ እቃዎች በበዓላት ወይም በወቅቶች በደንብ ይሸጣሉ — ወርሃዊ ሳይሆን ዓመታዊ ሽያጭን ያረጋግጡ።',

    ng_ch5_title: 'ብልህ ዋጋ አወጣጥ',
    ng_ch5_sub: 'ምግብን በትክክል እንዴት ዋጋ ማስቀመጥ እንደሚቻል',
    ng_ch5_desc: 'በወጪ ላይ የተመሰረተ ዋጋ፣ በተወዳዳሪ ላይ የተመሰረተ ዋጋ እና ዋጋ መጨመር ያለብዎት መቼ እንደሆነ።',
    ng_ch5_p1_title: 'ምግብን እንዴት ዋጋ ማስቀመጥ',
    ng_ch5_p1_l1_title: 'ዋጋን የሚወስኑ 8 ምክንያቶች',
    ng_ch5_p1_l1_body: '1. የንጥረ ነገር ወጪ\n2. የክፍልፋይ መጠን\n3. የሰው ኃይል (ዝግጅት + የማብሰል ጊዜ)\n4. ማሸጊያ (በተለይ ለማድረስ)\n5. የስራ ማስኬጃ ወጪዎች (ኪራይ፣ መገልገያዎች)\n6. የተወዳዳሪ ዋጋ\n7. የደንበኛ ተስፋዎች\n8. የሚፈለገው የትርፍ ህዳግ',
    ng_ch5_p1_example: 'የፓስታ ምግብ:\n• ንጥረ ነገሮች: ETB 50\n• የሰው ኃይል: ETB 20\n• ማሸጊያ: ETB 5\n• የአስተዳደር ወጪ: ETB 15\n• የሚፈለገው ህዳግ: 30%\n\nጠቅላላ ወጪ = ETB 90\nዒላማ ዋጋ = ETB 130',
    ng_ch5_p1_l2_title: 'የ30/30/30/10 ህግ',
    ng_ch5_p1_l2_body: 'ጤናማ ሬስቶራንት በግምት ይሰራል:\n• 30% የምግብ ወጪ\n• 30% የሰው ኃይል ወጪ\n• 30% የስራ ማስኬጃ ወጪዎች\n• 10% ትርፍ\n\nየምግብ ወጪዎ ከ35% ወይም የሰው ኃይል ከ35% በላይ ከሆነ ዋጋዎን ይገምግሙ።',
    ng_ch5_p2_title: 'በተወዳዳሪዎች ላይ ብቻ ተመስርተው ዋጋ አያስቀምጡ',
    ng_ch5_p2_l_title: 'እርስዎ ተወዳዳሪዎ አይደሉም',
    ng_ch5_p2_l_body: 'ሌላ ሬስቶራንት ምግብን በ ETB 200 ቢሸጥ በራስ-ሰር ETB 200 ማስከፈል አለብዎ ማለት አይደለም። ወጪዎችዎ የተለያዩ ናቸው። ንጥረ ነገሮችዎ የተለያዩ ናቸው። ክፍልፋዮችዎ የተለያዩ ናቸው። ቦታዎ የተለየ ነው። ኪራይዎ የተለየ ነው።',
    ng_ch5_p2_mistake: 'የተወዳዳሪ ዋጋዎችን መቅዳት ወደ ታች ውድድርን ያመጣል። በምትኩ በጥራት፣ በአገልግሎት እና በተሞክሮ ይወዳደሩ።',
    ng_ch5_p2_example: 'የተወዳዳሪ በርገር: ETB 180፣ የአካባቢ ስጋ ይጠቀማል፣ 120g ፓቲ\nየእርስዎ በርገር: ETB 280፣ ከውጭ የመጣ ስጋ ይጠቀማል፣ 200g ፓቲ፣ ጎርሜት ዳቦ\n\nዋጋዎን ወደ ETB 180 አይጣሉ። ETB 280ን በጥራት ያረጋግጡ።',
    ng_ch5_p2_action: 'የ3-ሬስቶራንት ንጽጽር ያድርጉ። ዋጋ እና ደንበኛው የሚያገኘውን ያስተውሉ። ዋጋዎ በጥራት መጽደቁን ያረጋግጡ፣ ገበያውን በመመሳሰል ብቻ አይደለም።',
    ng_ch5_p3_title: 'ዋጋ መቼ ማሳደግ አለብዎ?',
    ng_ch5_p3_l1_title: 'ዋጋ ለመጨመር ጊዜው እንደደረሰ የሚያሳዩ 6 ማስጠንቀቂያ ምልክቶች',
    ng_ch5_p3_l1_body: '1. የንጥረ ነገር ዋጋዎች ከ10% በላይ ጨምረዋል\n2. የምግብ ህዳግ ከወር ወር እያነሰ ነው\n3. የክፍልፋይ ወጪ ከዋጋ አንጻር በጣም ከፍተኛ ነው\n4. የአቅራቢ ዋጋዎች በቅርቡ ተቀይረዋል\n5. እቃው በጣም ተወዳጅ ነው (ደንበኞች ጭማሪውን ይቀበላሉ)\n6. ሬስቶራንቱ ከተወዳዳሪዎች አንጻር በተከታታይ ዝቅተኛ ዋጋ አለው',
    ng_ch5_p3_l2_title: 'ዋጋን በትክክል እንዴት ማሳደግ እንደሚቻል',
    ng_ch5_p3_l2_body: '1. ሁሉንም ዋጋዎች በአንድ ጊዜ አያሳድጉ\n2. ከበጣም ተወዳጅ እቃዎች ይጀምሩ (ትንሽ ተቃውሞ)\n3. በአንድ ጊዜ በ ETB 5-15 ያሳድጉ\n4. ለ2 ሳምንታት ሽያጭን ይመልከቱ\n5. ሽያጭ ከ10% በላይ ከወረደ በጣም ሄደዋል\n6. ሽያጭ ከቆመ ሌላ እቃ ያሳድጉ',
    ng_ch5_p3_example: 'የበርገር ዋጋ ከ ETB 200 ወደ ETB 215 ያሳድጉ (+7.5%)\n\nየቀድሞ: 100 ሽያጭ × ETB 200 = ETB 20,000\nአዲስ: 96 ሽያጭ × ETB 215 = ETB 20,640\n\nያነሰ ሽያጭ ግን ከፍተኛ ገቢ። ይህ ድል ነው።',
    ng_ch5_p3_insight: 'AOVዎ ETB {aov} ነው። ከፍተኛ 3 እቃዎችዎን በ5% ካሳደጉ AOV ~ETB 8 ይጨምራል ትርጉም ያለው ትራፊክ ሳያጡ።',
  }
};

// Create the context
// Provider component
export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    return localStorage.getItem('language') || 'en';
  });

  const t = (key) => {
    return translations[language]?.[key] ?? translations.en?.[key] ?? key;
  };

  useEffect(() => {
    localStorage.setItem('language', language);
  }, [language]);

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export default LanguageProvider;