require('dotenv').config();
const { Client } = require('@line/bot-sdk');
const readline = require('readline');
const fs = require('fs');
const path = require('path');

class LineSelfBot {
    constructor() {
        this.client = null;
        this.groups = [];
        this.isLoggedIn = false;
        this.rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout
        });
        
        // Configuration from .env
        this.config = {
            email: process.env.LINE_EMAIL,
            password: process.env.LINE_PASSWORD
        };
        
        this.loadCredentials();
    }

    loadCredentials() {
        const envPath = path.join(__dirname, '.env');
        if (!fs.existsSync(envPath)) {
            console.log('⚠️  .env file not found. Please create it with your LINE credentials.');
            this.createEnvTemplate();
        } else if (!this.config.email || this.config.email === 'your_line_email@example.com') {
            console.log('⚠️  Please configure your LINE credentials in .env file');
            console.log('📝 Edit .env file with your actual LINE email and password');
        }
    }

    createEnvTemplate() {
        const template = `# LINE Bot Credentials
LINE_EMAIL=your_line_email@example.com
LINE_PASSWORD=your_line_password

# Optional: Auto verification code (leave empty if you want to enter manually)
VERIFICATION_CODE=`;
        fs.writeFileSync('.env', template);
        console.log('📝 Created .env template. Please fill in your credentials.');
    }

    async initialize() {
        if (!this.config.email || this.config.email === 'your_line_email@example.com' || !this.config.password) {
            console.log('❌ Please configure your credentials in .env file');
            return;
        }

        try {
            console.log('🔐 Logging in with email and password...');
            
            // Create LINE client with email and password
            this.client = new Client();
            
            // Login with email and password
            await this.login();
            
        } catch (error) {
            console.error('❌ Failed to initialize bot:', error.message);
        }
    }

    async login() {
        try {
            // Attempt login with email and password
            const authResult = await this.client.loginWithCredential(this.config.email, this.config.password);
            
            if (authResult.requiresVerification) {
                console.log('🔐 Verification code required!');
                const verificationCode = await this.getVerificationCode();
                
                // Submit verification code
                await this.client.submitVerificationCode(verificationCode);
                console.log('✅ Verification code submitted successfully!');
            }
            
            this.isLoggedIn = true;
            console.log('✅ Successfully logged in to LINE!');
            
            // Set up event listeners
            this.setupEventListeners();
            
            // Load groups
            await this.loadGroups();
            
        } catch (error) {
            if (error.message.includes('verification')) {
                console.log('🔐 Verification required. Please check your LINE app for the verification code.');
                const verificationCode = await this.getVerificationCode();
                await this.client.submitVerificationCode(verificationCode);
                
                // Retry login after verification
                await this.login();
            } else {
                throw error;
            }
        }
    }
    
    async getVerificationCode() {
        return new Promise((resolve) => {
            this.rl.question('🔢 Please enter the verification code: ', (code) => {
                resolve(code.trim());
            });
        });
    }
    
    setupEventListeners() {
        // Listen for incoming messages
        this.client.on('message', async (message) => {
            if (message.text) {
                await this.handleCommand(message.text, message.replyToken);
            }
        });
        
        console.log('👂 Event listeners set up for incoming messages');
    }
    
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    
    async loadGroups() {
        try {
            console.log('📱 Loading groups...');
            
            // Get all groups the user has joined
            const groups = await this.client.getGroups();
            this.groups = groups || [];
            
            console.log(`✅ Loaded ${this.groups.length} groups`);
        } catch (error) {
            console.error('❌ Failed to load groups:', error.message);
            console.log('ℹ️  Using placeholder group data for demonstration');
            // Fallback to placeholder data
            this.groups = [
                { id: 'group1', name: 'Sample Group 1' },
                { id: 'group2', name: 'Sample Group 2' }
            ];
        }
    }

    async handleCommand(message, replyToken) {
        if (!message.startsWith('.')) return;

        const parts = message.slice(1).split(' ');
        const command = parts[0].toLowerCase();
        const args = parts.slice(1).join(' ');

        switch (command) {
            case 'help':
                await this.handleHelp(replyToken);
                break;
            case 'group':
                await this.handleGroupCount(replyToken);
                break;
            case 'pro':
                await this.handleBroadcast(args, replyToken);
                break;
            default:
                await this.replyMessage(replyToken, `❌ Unknown command: .${command}\nType .help for available commands`);
        }
    }

    async handleHelp(replyToken) {
        const helpText = `🤖 **LINE Self-Bot Commands**:\n\n` +
            `• **.help** - Show this help message\n` +
            `• **.group** - Count and display joined groups\n` +
            `• **.pro [text]** - Broadcast message to all groups (2s delay between each)\n\n` +
            `💡 All commands start with a dot (.)`;
        
        await this.replyMessage(replyToken, helpText);
    }

    async handleGroupCount(replyToken) {
        try {
            // Placeholder implementation
            const groupCount = this.groups.length;
            const message = `📊 **Group Statistics**:\n\n` +
                `• Total groups: ${groupCount}\n` +
                `• Status: Active\n\n` +
                `ℹ️  Note: Actual group counting requires LINE API setup`;
            
            await this.replyMessage(replyToken, message);
        } catch (error) {
            await this.replyMessage(replyToken, '❌ Failed to get group information');
        }
    }

    async handleBroadcast(text, replyToken) {
        if (!text || text.trim() === '') {
            await this.replyMessage(replyToken, '❌ Please provide text to broadcast\nUsage: .pro [your message]');
            return;
        }

        if (this.groups.length === 0) {
            await this.replyMessage(replyToken, '❌ No groups available for broadcasting');
            return;
        }

        try {
            console.log(`📢 Broadcasting message to ${this.groups.length} groups...`);
            
            let successCount = 0;
            for (let i = 0; i < this.groups.length; i++) {
                const group = this.groups[i];
                
                try {
                    // Send message to group
                    await this.client.sendMessage(group.id, {
                        type: 'text',
                        text: text
                    });
                    
                    console.log(`✅ Sent to group ${i + 1}/${this.groups.length}: ${group.name || group.id}`);
                    successCount++;
                    
                    // 2-second delay between messages
                    if (i < this.groups.length - 1) {
                        await this.sleep(2000);
                    }
                } catch (error) {
                    console.error(`❌ Failed to send to group ${i + 1}:`, error.message);
                }
            }
            
            await this.replyMessage(replyToken, `✅ Successfully broadcasted message to ${successCount}/${this.groups.length} groups`);
            
        } catch (error) {
            console.error('❌ Broadcast failed:', error.message);
            await this.replyMessage(replyToken, '❌ Failed to broadcast message');
        }
    }

    async replyMessage(replyToken, text) {
        try {
            if (this.client && replyToken) {
                await this.client.replyMessage(replyToken, {
                    type: 'text',
                    text: text
                });
            }
        } catch (error) {
            console.error('❌ Failed to reply:', error.message);
        }
    }
    
    // Email/Password login info display
    showLoginInfo() {
        console.log('🔐 Email & Password Login');
        console.log('================================');
        console.log('Using credentials from .env file for secure login.');
        console.log('If verification is required, you will be prompted to enter the code.');
        console.log('================================');
    }
}

// Initialize and start the bot
async function main() {
    console.log('🚀 Starting LINE Self-Bot...');
    console.log('================================');
    
    const bot = new LineSelfBot();
    
    // Show login info
    bot.showLoginInfo();
    
    // Initialize bot
    await bot.initialize();
    
    if (bot.isLoggedIn) {
        console.log('✅ Bot is ready!');
        console.log('📝 Available commands: .help, .group, .pro [text]');
        console.log('💡 All commands start with a dot (.)');
        console.log('🔔 Listening for incoming messages...');
    } else {
        console.log('❌ Bot initialization failed. Please check your credentials.');
    }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
    console.log('\n👋 Shutting down LINE Self-Bot...');
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('\n👋 Shutting down LINE Self-Bot...');
    process.exit(0);
});

// Start the bot
main().catch(console.error);
