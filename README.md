# LINE Self-Bot

A Node.js self-bot for LINE with QR code login and command handling capabilities.

## Features

- 🔐 **QR Code Login** - Secure authentication via QR code
- 💬 **Command System** - Handle commands starting with `.` prefix
- 📊 **Group Management** - Count and manage joined groups
- 📢 **Broadcast Messages** - Send messages to all groups with 2-second delay
- 🛡️ **Error Handling** - Robust error handling and logging

## Commands

All commands start with a dot (`.`):

- `.help` - Show available commands and usage
- `.group` - Display count of joined groups
- `.pro [text]` - Broadcast text message to all groups (2s delay between each)

## Installation

1. **Clone or download** this project
2. **Install dependencies**:
   ```bash
   npm install
   ```

## Setup

1. **Create LINE Developer Account**:
   - Go to [LINE Developers Console](https://developers.line.biz/)
   - Create a new provider and channel (Messaging API)

2. **Configure Credentials**:
   - After running the bot once, a `credentials.json` file will be created
   - Fill in your actual LINE credentials:
   ```json
   {
     "channelAccessToken": "YOUR_ACTUAL_CHANNEL_ACCESS_TOKEN",
     "channelSecret": "YOUR_ACTUAL_CHANNEL_SECRET"
   }
   ```

## Usage

1. **Start the bot**:
   ```bash
   npm start
   ```
   or
   ```bash
   node bot.js
   ```

2. **QR Code Login**:
   - The bot will display a QR code (simulation in current version)
   - Scan with your LINE app to authenticate

3. **Use Commands**:
   - Send messages starting with `.` to execute commands
   - Example: `.help` to see all available commands

## Example Commands

```bash
.help                    # Show help message
.group                   # Count joined groups
.pro Hello everyone!    # Broadcast "Hello everyone!" to all groups
```

## Project Structure

```
line-self-bot/
├── bot.js              # Main bot script
├── package.json        # Node.js dependencies
├── credentials.json    # LINE API credentials (auto-generated)
└── README.md          # This file
```

## Dependencies

- `@line/bot-sdk` - Official LINE Bot SDK
- `qrcode-terminal` - QR code display in terminal
- `axios` - HTTP client for API requests

## Important Notes

⚠️ **Disclaimer**: This is a self-bot implementation. Please ensure you comply with LINE's Terms of Service when using automated bots.

- The current implementation includes placeholders for some LINE API features
- Full group management requires additional LINE API setup
- Always test with a development account before production use

## Troubleshooting

1. **Credentials Error**:
   - Ensure `credentials.json` is properly configured
   - Check that your LINE channel is active

2. **Permission Issues**:
   - On Windows, you may need to run PowerShell as Administrator
   - Use: `powershell -ExecutionPolicy Bypass -Command "npm install"`

3. **QR Code Issues**:
   - The current version shows a simulated QR code
   - Actual QR code login requires additional implementation

## Development

To extend the bot:

1. Add new commands in the `handleCommand` method
2. Implement additional LINE API features as needed
3. Add error handling for new functionality

## License

MIT License - feel free to use and modify for your own purposes.
