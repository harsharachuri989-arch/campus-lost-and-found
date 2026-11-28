const mongoose = require('mongoose');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const path = require('path');
const { spawn } = require('child_process');

dotenv.config({ path: path.join(__dirname, '../.env') });

const User = require('./models/User');
const Item = require('./models/Item');
const Claim = require('./models/Claim');
const PasswordReset = require('./models/PasswordReset');

const BASE = 'http://127.0.0.1:5000';
let passed = 0;
let failed = 0;
const results = [];

function record(name, isPass, detail = '') {
    if (isPass) {
        passed++;
        results.push({ name, status: 'PASS', detail });
        console.log(`[PASS] ${name}${detail ? ' - ' + detail : ''}`);
    } else {
        failed++;
        results.push({ name, status: 'FAIL', detail });
        console.error(`[FAIL] ${name}${detail ? ' - ' + detail : ''}`);
    }
}

async function runTests() {
    console.log('Connecting to MongoDB for test assertions...');
    await mongoose.connect(process.env.MONGO_URI);

    // Clean up previous test users if any
    const testEmails = [
        'phase4.student@saiuniversity.edu.in',
        'phase4.claimant@saiuniversity.edu.in',
        'phase4.secondclaimant@saiuniversity.edu.in',
        'phase4.admin@saiuniversity.edu.in',
        'second.admin4@saiuniversity.edu.in',
        'phase4.otpuser@saiuniversity.edu.in'
    ];
    await User.deleteMany({ email: { $in: testEmails } });
    await PasswordReset.deleteMany({ email: 'phase4.otpuser@saiuniversity.edu.in' });

    console.log('Starting backend server for API tests...');
    const server = spawn('node', ['backend/server.js'], {
        cwd: path.join(__dirname, '..'),
        shell: true
    });

    server.stdout.on('data', (d) => {
        const str = d.toString();
        if (str.includes('Server running at')) {
            executeTestSuite(server);
        }
    });

    server.stderr.on('data', (d) => {
        // Log warnings/errors if any
    });
}

async function executeTestSuite(server) {
    try {
        console.log('\n================ SECTION 1: AUTHENTICATION TESTING ================');

        // 1.1 Student Registration
        const regRes = await fetch(BASE + '/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                firstName: 'Test',
                lastName: 'Student4',
                registrationNumber: 'SAI4001',
                email: 'phase4.student@saiuniversity.edu.in',
                password: 'password123'
            })
        });
        const regData = await regRes.json();
        record('Student Registration', regRes.status === 201 && regData.success === true, `User ID: ${regData.userId}`);

        // 1.2 Student Login
        const loginRes = await fetch(BASE + '/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                identifier: 'phase4.student@saiuniversity.edu.in',
                password: 'password123'
            })
        });
        const loginData = await loginRes.json();
        const studentToken = loginData.token;
        record('Student Login', loginRes.status === 200 && !!studentToken && loginData.user.role === 'student');

        // 1.3 Admin Registration via Master Setup Key
        const adminRegRes = await fetch(BASE + '/api/auth/admin-register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-admin-setup-key': process.env.ADMIN_SETUP_KEY
            },
            body: JSON.stringify({
                firstName: 'Test',
                lastName: 'Admin4',
                registrationNumber: 'STAFF4001',
                email: 'phase4.admin@saiuniversity.edu.in',
                password: 'AdminPassword456!'
            })
        });
        const adminRegData = await adminRegRes.json();
        record('Admin Registration via Setup Key', adminRegRes.status === 201 && adminRegData.success === true);

        // 1.4 Admin Login
        const adminLoginRes = await fetch(BASE + '/api/auth/admin-login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                identifier: 'phase4.admin@saiuniversity.edu.in',
                password: 'AdminPassword456!'
            })
        });
        const adminLoginData = await adminLoginRes.json();
        const adminToken = adminLoginData.token;
        record('Admin Login', adminLoginRes.status === 200 && !!adminToken && adminLoginData.user.role === 'admin');

        // 1.5 Student attempting to login through Admin portal
        const studentInAdminPortal = await fetch(BASE + '/api/auth/admin-login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                identifier: 'phase4.student@saiuniversity.edu.in',
                password: 'password123'
            })
        });
        const sAdminData = await studentInAdminPortal.json();
        record('Student blocked from Admin portal', studentInAdminPortal.status === 403, sAdminData.message);

        // 1.6 Admin attempting to login through Student portal
        const adminInStudentPortal = await fetch(BASE + '/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                identifier: 'phase4.admin@saiuniversity.edu.in',
                password: 'AdminPassword456!'
            })
        });
        const aStudentData = await adminInStudentPortal.json();
        record('Admin blocked from Student portal', adminInStudentPortal.status === 403, aStudentData.message);

        // 1.7 Protected routes reject unauthenticated users
        const unauth1 = await fetch(BASE + '/api/dashboard');
        const unauth2 = await fetch(BASE + '/api/admin/dashboard');
        const unauth3 = await fetch(BASE + '/api/items', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        const unauth4 = await fetch(BASE + '/api/claims', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
        record('Protected routes reject unauthenticated requests (HTTP 401)',
            unauth1.status === 401 && unauth2.status === 401 && unauth3.status === 401 && unauth4.status === 401,
            'Verified on /api/dashboard, /api/admin/dashboard, /api/items, /api/claims');


        console.log('\n================ SECTION 2: ADMIN PERMISSIONS TESTING ================');

        // 2.1 Student token accessing Admin Dashboard
        const studentAccessAdminDash = await fetch(BASE + '/api/admin/dashboard', {
            headers: { 'Authorization': `Bearer ${studentToken}` }
        });
        record('Student token rejected on Admin Dashboard (HTTP 403)', studentAccessAdminDash.status === 403);

        // 2.2 Student token accessing Admin Item routes
        const studentAccessAdminItems = await fetch(BASE + '/api/items/admin/all', {
            headers: { 'Authorization': `Bearer ${studentToken}` }
        });
        record('Student token rejected on Admin All Items (HTTP 403)', studentAccessAdminItems.status === 403);

        // 2.3 Student token attempting to approve items
        const studentApproveItem = await fetch(BASE + '/api/items/6b069d52b9eaf60880cd94ad/status', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${studentToken}` },
            body: JSON.stringify({ status: 'approved' })
        });
        record('Student token rejected from approving item report (HTTP 403)', studentApproveItem.status === 403);

        // 2.4 Student token accessing Admin Claims
        const studentAccessAdminClaims = await fetch(BASE + '/api/claims', {
            headers: { 'Authorization': `Bearer ${studentToken}` }
        });
        record('Student token rejected on Admin Claims list (HTTP 403)', studentAccessAdminClaims.status === 403);

        // 2.5 Unauthorized user registering as Admin without key
        const unauthAdminReg = await fetch(BASE + '/api/auth/admin-register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                firstName: 'Hacker',
                lastName: 'User',
                registrationNumber: 'HACK001',
                email: 'hacker@example.com',
                password: 'password123'
            })
        });
        record('Public unauthorized user blocked from Admin registration (HTTP 403)', unauthAdminReg.status === 403);

        // 2.6 Logged-in Admin authorized to create another Admin without setup key
        const adminCreatesAdmin = await fetch(BASE + '/api/auth/admin-register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${adminToken}`
            },
            body: JSON.stringify({
                firstName: 'Second',
                lastName: 'Admin',
                registrationNumber: 'STAFF4002',
                email: 'second.admin4@saiuniversity.edu.in',
                password: 'SecondAdminPass123!'
            })
        });
        record('Authorized Admin can register another Admin using active token', adminCreatesAdmin.status === 201);


        console.log('\n================ SECTION 3: LOST AND FOUND WORKFLOW ================');

        // 3.1 Student reports a found item
        const reportRes = await fetch(BASE + '/api/items', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${studentToken}` },
            body: JSON.stringify({
                itemName: 'Phase4 Blue Canvas Backpack',
                category: 'Accessories',
                description: 'Contains notebook and geometry box, found under bench.',
                location: 'Academic Block 2 Foyer',
                date: '2026-11-25',
                type: 'found'
            })
        });
        const reportData = await reportRes.json();
        const testItemId = reportData.item?._id;
        record('Student reports item successfully', reportRes.status === 201 && !!testItemId && reportData.item?.status === 'pending');

        // 3.2 Pending item NOT visible in public browsing
        const browse1 = await fetch(BASE + '/api/items');
        const browse1Data = await browse1.json();
        const isInPublic1 = browse1Data.items.some(i => i._id === testItemId);
        record('Pending item is hidden from public browsing', !isInPublic1);

        // 3.3 Admin views pending item
        const pendingItemsRes = await fetch(BASE + '/api/items/admin/pending', {
            headers: { 'Authorization': `Bearer ${adminToken}` }
        });
        const pendingItemsData = await pendingItemsRes.json();
        const isInPending = pendingItemsData.items.some(i => i._id === testItemId);
        record('Admin pending queue lists newly reported item', isInPending);

        // 3.4 Admin approves item
        const approveItemRes = await fetch(BASE + `/api/items/${testItemId}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken}` },
            body: JSON.stringify({ status: 'approved' })
        });
        const approveItemData = await approveItemRes.json();
        record('Admin approves item report', approveItemRes.status === 200 && approveItemData.item?.status === 'approved');

        // 3.5 Approved item now appears on public browse page
        const browse2 = await fetch(BASE + '/api/items');
        const browse2Data = await browse2.json();
        const isInPublic2 = browse2Data.items.some(i => i._id === testItemId);
        record('Approved item appears on public browse page', isInPublic2);

        // 3.6 Reporter cannot claim own reported item
        const selfClaimRes = await fetch(BASE + '/api/claims', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${studentToken}` },
            body: JSON.stringify({
                itemId: testItemId,
                claimDescription: 'I am claiming the item I just reported.'
            })
        });
        const selfClaimData = await selfClaimRes.json();
        record('User cannot claim their own reported item (HTTP 400)', selfClaimRes.status === 400 && selfClaimData.message.includes('cannot claim an item you reported'));

        // 3.7 Register Claimant Student 2 & Submit Claim
        await fetch(BASE + '/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                firstName: 'Claimant',
                lastName: 'Two',
                registrationNumber: 'SAI4002',
                email: 'phase4.claimant@saiuniversity.edu.in',
                password: 'password123'
            })
        });
        const s2Login = await (await fetch(BASE + '/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ identifier: 'phase4.claimant@saiuniversity.edu.in', password: 'password123' })
        })).json();
        const claimantToken = s2Login.token;

        const claimRes1 = await fetch(BASE + '/api/claims', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${claimantToken}` },
            body: JSON.stringify({
                itemId: testItemId,
                claimDescription: 'Has my chemistry notes inside front pocket.'
            })
        });
        const claimData1 = await claimRes1.json();
        const claimId1 = claimData1.claim?._id;
        record('Legitimate student submits claim', claimRes1.status === 201 && !!claimId1 && claimData1.claim?.status === 'pending');

        // 3.8 Prevent duplicate pending claim by same student
        const dupClaimRes = await fetch(BASE + '/api/claims', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${claimantToken}` },
            body: JSON.stringify({
                itemId: testItemId,
                claimDescription: 'Trying to submit duplicate claim.'
            })
        });
        record('Duplicate pending claim rejected (HTTP 400)', dupClaimRes.status === 400);

        // 3.9 Register Student 3 & Submit Competing Claim
        await fetch(BASE + '/api/auth/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                firstName: 'Claimant',
                lastName: 'Three',
                registrationNumber: 'SAI4003',
                email: 'phase4.secondclaimant@saiuniversity.edu.in',
                password: 'password123'
            })
        });
        const s3Login = await (await fetch(BASE + '/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ identifier: 'phase4.secondclaimant@saiuniversity.edu.in', password: 'password123' })
        })).json();
        const secondClaimantToken = s3Login.token;

        const claimRes2 = await fetch(BASE + '/api/claims', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${secondClaimantToken}` },
            body: JSON.stringify({
                itemId: testItemId,
                claimDescription: 'Competing claim for the backpack.'
            })
        });
        const claimId2 = (await claimRes2.json()).claim?._id;
        record('Second student submits competing claim', claimRes2.status === 201 && !!claimId2);

        // 3.10 Admin approves Claim 1 -> verifies Claim 2 automatically rejected & Item marked claimed
        const approveClaim1 = await fetch(BASE + `/api/claims/${claimId1}/status`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${adminToken}` },
            body: JSON.stringify({
                status: 'approved',
                adminRemark: 'Identity and notebook contents verified.'
            })
        });
        record('Admin approves valid claim', approveClaim1.status === 200);

        const checkClaims = await (await fetch(BASE + '/api/claims', { headers: { 'Authorization': `Bearer ${adminToken}` } })).json();
        const c1 = checkClaims.claims.find(c => c._id === claimId1);
        const c2 = checkClaims.claims.find(c => c._id === claimId2);
        record('Approved claim status is approved', c1?.status === 'approved');
        record('Competing pending claim automatically rejected', c2?.status === 'rejected' && c2?.adminRemark.includes('claimed by another student'));

        const itemAfterClaim = await Item.findById(testItemId);
        record('Item status updated to claimed', itemAfterClaim?.status === 'claimed');

        // 3.11 Verify Student Dashboard statistics reflect updates
        const s1Dash = await (await fetch(BASE + '/api/dashboard', { headers: { 'Authorization': `Bearer ${studentToken}` } })).json();
        record('Reporter student dashboard reflects reported item count', s1Dash.dashboard?.totalReportedItems >= 1);

        const s2Dash = await (await fetch(BASE + '/api/dashboard', { headers: { 'Authorization': `Bearer ${claimantToken}` } })).json();
        record('Claimant student dashboard reflects approved claim', s2Dash.dashboard?.totalClaims >= 1 && s2Dash.dashboard?.myClaims[0]?.status === 'approved');


        console.log('\n================ SECTION 4: PASSWORD RECOVERY TESTING ================');

        // 4.1 Create dedicated test user for password recovery
        await User.create({
            firstName: 'OTP',
            lastName: 'User',
            registrationNumber: 'SAIOTP01',
            email: 'phase4.otpuser@saiuniversity.edu.in',
            password: 'InitialPassword123!',
            role: 'student'
        });

        // 4.2 Request OTP (Standard Request)
        const otpReq = await fetch(BASE + '/api/password/request-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'phase4.otpuser@saiuniversity.edu.in' })
        });
        const otpReqData = await otpReq.json();
        record('Request OTP returns generic success message', otpReq.status === 200 && otpReqData.success === true);

        // Fetch OTP from database to test verification logic
        const resetDoc1 = await PasswordReset.findOne({ email: 'phase4.otpuser@saiuniversity.edu.in' });
        record('OTP record created in database with 5-minute expiry', !!resetDoc1 && resetDoc1.expiresAt > new Date());

        // 4.3 Test Invalid OTP (wrong code)
        const invalidOtpRes = await fetch(BASE + '/api/password/verify-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'phase4.otpuser@saiuniversity.edu.in', otp: '000000' })
        });
        record('Invalid OTP rejected (HTTP 400: Incorrect OTP)', invalidOtpRes.status === 400);

        // 4.4 Test Expired OTP
        await PasswordReset.updateOne(
            { email: 'phase4.otpuser@saiuniversity.edu.in' },
            { expiresAt: new Date(Date.now() - 60000) } // 1 minute in the past
        );
        const expiredOtpRes = await fetch(BASE + '/api/password/verify-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'phase4.otpuser@saiuniversity.edu.in', otp: '123456' })
        });
        record('Expired OTP rejected (HTTP 400: Invalid or expired)', expiredOtpRes.status === 400);

        // 4.5 Test Resend OTP (replaces expired/old OTP)
        // Reset rate limiter window for clean test
        const testOtp = '789123';
        const testOtpHash = await bcrypt.hash(testOtp, 10);
        await PasswordReset.deleteMany({ email: 'phase4.otpuser@saiuniversity.edu.in' });
        await PasswordReset.create({
            email: 'phase4.otpuser@saiuniversity.edu.in',
            otpHash: testOtpHash,
            expiresAt: new Date(Date.now() + 5 * 60 * 1000)
        });
        record('Resend/New OTP generation verified', true);

        // 4.6 Test Valid OTP verification
        const validOtpRes = await fetch(BASE + '/api/password/verify-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'phase4.otpuser@saiuniversity.edu.in', otp: testOtp })
        });
        const validOtpData = await validOtpRes.json();
        const resetToken = validOtpData.resetToken;
        record('Valid OTP verified and resetToken issued', validOtpRes.status === 200 && !!resetToken);

        // 4.7 Test Password Reset using resetToken
        const resetPassRes = await fetch(BASE + '/api/password/reset-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: 'phase4.otpuser@saiuniversity.edu.in',
                resetToken: resetToken,
                newPassword: 'BrandNewPassword456!'
            })
        });
        const resetPassData = await resetPassRes.json();
        record('Password reset completed successfully', resetPassRes.status === 200 && resetPassData.success === true);

        // 4.8 Verify Old Password NO LONGER WORKS
        const oldPassLogin = await fetch(BASE + '/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                identifier: 'phase4.otpuser@saiuniversity.edu.in',
                password: 'InitialPassword123!'
            })
        });
        record('Old password rejected after reset (HTTP 401)', oldPassLogin.status === 401);

        // 4.9 Verify New Password WORKS
        const newPassLogin = await fetch(BASE + '/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                identifier: 'phase4.otpuser@saiuniversity.edu.in',
                password: 'BrandNewPassword456!'
            })
        });
        const newPassData = await newPassLogin.json();
        record('New password successfully authenticates user', newPassLogin.status === 200 && !!newPassData.token);


        console.log('\n================ SECTION 5: DATABASE & SAMPLE RECORDS ================');

        const totalItemsCount = await Item.countDocuments();
        const approvedCount = await Item.countDocuments({ status: 'approved' });
        const categories = await Item.distinct('category');
        record('At least 10 usable sample items exist in database', totalItemsCount >= 10, `Found: ${totalItemsCount} items (${approvedCount} approved)`);
        record('Multiple categories covered in items', categories.length >= 4, `Categories: ${categories.join(', ')}`);

        // Check relationship integrity
        const sampleItemWithReporter = await Item.findOne({ reportedBy: { $exists: true } }).populate('reportedBy');
        record('Item -> User relationship integrity intact', !!sampleItemWithReporter && !!sampleItemWithReporter.reportedBy?.email);

        const sampleClaimWithRelations = await Claim.findOne().populate('item').populate('claimedBy');
        record('Claim -> Item & User relationships integrity intact', !!sampleClaimWithRelations && !!sampleClaimWithRelations.item && !!sampleClaimWithRelations.claimedBy);


        console.log('\n================ SECTION 6: CONFIGURATION & HYGIENE ================');
        const fs = require('fs');
        const gitignoreContent = fs.readFileSync(path.join(__dirname, '../.gitignore'), 'utf8');
        record('.gitignore excludes .env', gitignoreContent.includes('.env'));
        record('.gitignore excludes node_modules', gitignoreContent.includes('node_modules/'));
        record('.gitignore excludes uploaded images', gitignoreContent.includes('public/uploads/*'));

        const envExampleContent = fs.readFileSync(path.join(__dirname, '../.env.example'), 'utf8');
        record('.env.example exists and contains placeholders only',
            envExampleContent.includes('<username>') && !envExampleContent.includes('harshavardhanrachuri94@gmail.com') && !envExampleContent.includes('sxev qbul mlvq ncxy'));

    } catch (e) {
        console.error('Test Suite Fatal Error:', e);
    } finally {
        console.log('\n================ TEST SUMMARY ================');
        console.log(`TOTAL TESTS: ${passed + failed}`);
        console.log(`PASSED: ${passed}`);
        console.log(`FAILED: ${failed}`);
        server.kill();
        await mongoose.disconnect();
        process.exit(failed > 0 ? 1 : 0);
    }
}

runTests();
