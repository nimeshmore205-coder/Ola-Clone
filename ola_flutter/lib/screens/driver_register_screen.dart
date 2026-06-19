import 'package:flutter/material.dart';
import '../theme/app_theme.dart';
import '../services/firebase_service.dart' as fb;

class DriverRegisterScreen extends StatefulWidget {
  const DriverRegisterScreen({super.key});

  @override
  State<DriverRegisterScreen> createState() => _DriverRegisterScreenState();
}

class _DriverRegisterScreenState extends State<DriverRegisterScreen>
    with SingleTickerProviderStateMixin {
  final _nameController = TextEditingController();
  final _phoneController = TextEditingController();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _plateController = TextEditingController();
  final _licenseController = TextEditingController();
  String _vehicleType = 'Car';
  bool _loading = false;
  int _step = 1;

  late AnimationController _fadeController;
  late Animation<double> _fadeAnim;

  @override
  void initState() {
    super.initState();
    _fadeController = AnimationController(vsync: this, duration: const Duration(milliseconds: 500));
    _fadeAnim = Tween<double>(begin: 0, end: 1).animate(CurvedAnimation(parent: _fadeController, curve: Curves.easeOut));
    _fadeController.forward();
  }

  @override
  void dispose() {
    _nameController.dispose();
    _phoneController.dispose();
    _emailController.dispose();
    _passwordController.dispose();
    _plateController.dispose();
    _licenseController.dispose();
    _fadeController.dispose();
    super.dispose();
  }

  void _goToStep2() {
    if (_nameController.text.isEmpty || _emailController.text.isEmpty ||
        _passwordController.text.isEmpty || _phoneController.text.isEmpty) {
      _showError('Please fill in all account details');
      return;
    }
    setState(() => _step = 2);
    _fadeController.reset();
    _fadeController.forward();
  }

  Future<void> _registerDriver() async {
    if (_plateController.text.isEmpty || _licenseController.text.isEmpty) {
      _showError('Please fill in all vehicle details');
      return;
    }

    setState(() => _loading = true);
    try {
      final result = await fb.registerDriverFull(
        _nameController.text.trim(),
        _phoneController.text.trim(),
        _emailController.text.trim(),
        _passwordController.text,
        _plateController.text.trim(),
        _licenseController.text.trim(),
        _vehicleType,
      );
      if (!mounted) return;
      Navigator.of(context).pushReplacementNamed('/driver-dashboard',
          arguments: {'user': result['user'], 'driver': result['driver']});
    } catch (err) {
      if (!mounted) return;
      _showError(err.toString());
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  void _showError(String msg) {
    ScaffoldMessenger.of(context)
        .showSnackBar(SnackBar(content: Text(msg), backgroundColor: AppColors.danger));
  }

  @override
  Widget build(BuildContext context) {
    final topPadding = MediaQuery.of(context).padding.top;

    return Scaffold(
      backgroundColor: AppColors.bg,
      body: Column(
        children: [
          // Header
          Container(
            padding: EdgeInsets.only(top: topPadding + AppSpacing.md, bottom: AppSpacing.md,
                left: AppSpacing.lg, right: AppSpacing.lg),
            child: Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                _backButton(),
                const Text('Driver Registration',
                    style: TextStyle(fontSize: AppFontSizes.lg, fontWeight: FontWeight.w700, color: AppColors.text)),
                const SizedBox(width: 40),
              ],
            ),
          ),

          // Progress Bar
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: AppSpacing.xxl),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.end,
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(2),
                  child: LinearProgressIndicator(
                    value: _step == 1 ? 0.5 : 1.0,
                    backgroundColor: AppColors.bgLight,
                    valueColor: const AlwaysStoppedAnimation<Color>(AppColors.primary),
                    minHeight: 4,
                  ),
                ),
                const SizedBox(height: AppSpacing.xs),
                Text('Step $_step of 2',
                    style: const TextStyle(fontSize: AppFontSizes.xs, color: AppColors.textMuted)),
              ],
            ),
          ),

          // Form
          Expanded(
            child: SingleChildScrollView(
              padding: const EdgeInsets.symmetric(horizontal: AppSpacing.xxl),
              child: FadeTransition(
                opacity: _fadeAnim,
                child: _step == 1 ? _buildStep1() : _buildStep2(),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildStep1() {
    return Column(
      children: [
        const SizedBox(height: AppSpacing.xxxl),
        const Text('👤', style: TextStyle(fontSize: 56)),
        const SizedBox(height: AppSpacing.lg),
        const Text('Account Details',
            style: TextStyle(fontSize: AppFontSizes.xxl, fontWeight: FontWeight.w700, color: AppColors.text)),
        const SizedBox(height: AppSpacing.xs),
        const Text('Create your driver account',
            style: TextStyle(fontSize: AppFontSizes.md, color: AppColors.textSecondary)),
        const SizedBox(height: AppSpacing.xxxl),
        _labeledInput('FULL NAME', 'e.g., John Doe', _nameController),
        _labeledInput('PHONE NUMBER', 'e.g., 9876543210', _phoneController, keyboardType: TextInputType.phone),
        _labeledInput('EMAIL ADDRESS', 'e.g., driver@ola.com', _emailController, keyboardType: TextInputType.emailAddress),
        _labeledInput('PASSWORD', 'Min. 6 characters', _passwordController, obscure: true),
        const SizedBox(height: AppSpacing.lg),
        SizedBox(
          width: double.infinity, height: 52,
          child: ElevatedButton(
            onPressed: _goToStep2,
            child: Row(mainAxisAlignment: MainAxisAlignment.center, children: const [
              Text('Continue'), SizedBox(width: AppSpacing.sm), Text('→', style: TextStyle(fontSize: 20)),
            ]),
          ),
        ),
        const SizedBox(height: AppSpacing.xxl),
      ],
    );
  }

  Widget _buildStep2() {
    return Column(
      children: [
        const SizedBox(height: AppSpacing.xxxl),
        const Text('🚕', style: TextStyle(fontSize: 56)),
        const SizedBox(height: AppSpacing.lg),
        const Text('Vehicle Details',
            style: TextStyle(fontSize: AppFontSizes.xxl, fontWeight: FontWeight.w700, color: AppColors.text)),
        const SizedBox(height: AppSpacing.xs),
        const Text('Enter your vehicle and license info',
            style: TextStyle(fontSize: AppFontSizes.md, color: AppColors.textSecondary)),
        const SizedBox(height: AppSpacing.xxxl),
        _labeledInput('TAXI PLATE NUMBER', 'e.g., MH-01-AB-1234', _plateController, capitalization: TextCapitalization.characters),
        _labeledInput('LICENSE NUMBER', 'e.g., DL-1234567890', _licenseController, capitalization: TextCapitalization.characters),

        // Vehicle Type
        Padding(
          padding: const EdgeInsets.only(bottom: AppSpacing.xl),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('VEHICLE TYPE',
                  style: TextStyle(fontSize: AppFontSizes.xs, fontWeight: FontWeight.w600,
                      color: AppColors.textSecondary, letterSpacing: 1)),
              const SizedBox(height: AppSpacing.sm),
              Wrap(
                spacing: 8, runSpacing: 8,
                children: ['Car', 'Bike', 'Scooty', 'Rickshaw'].map((type) {
                  final selected = _vehicleType == type;
                  return GestureDetector(
                    onTap: () => setState(() => _vehicleType = type),
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 200),
                      width: (MediaQuery.of(context).size.width - AppSpacing.xxl * 2 - 8) / 2,
                      padding: const EdgeInsets.symmetric(vertical: AppSpacing.md),
                      decoration: BoxDecoration(
                        color: selected ? AppColors.primary.withValues(alpha: 0.1) : AppColors.bgLight,
                        borderRadius: BorderRadius.circular(AppRadius.md),
                        border: Border.all(
                          color: selected ? AppColors.primary : AppColors.border, width: 1.5),
                      ),
                      alignment: Alignment.center,
                      child: Text(type,
                          style: TextStyle(
                            fontSize: AppFontSizes.md, fontWeight: FontWeight.w600,
                            color: selected ? AppColors.primary : AppColors.textSecondary)),
                    ),
                  );
                }).toList(),
              ),
            ],
          ),
        ),

        SizedBox(
          width: double.infinity, height: 52,
          child: ElevatedButton(
            onPressed: _loading ? null : _registerDriver,
            child: _loading
                ? const SizedBox(width: 22, height: 22, child: CircularProgressIndicator(strokeWidth: 2.5, color: AppColors.textOnPrimary))
                : Row(mainAxisAlignment: MainAxisAlignment.center, children: const [
                    Text('Complete Registration'), SizedBox(width: AppSpacing.sm), Text('✓', style: TextStyle(fontSize: 20)),
                  ]),
          ),
        ),
        const SizedBox(height: AppSpacing.xxl),
      ],
    );
  }

  Widget _labeledInput(String label, String hint, TextEditingController controller,
      {TextInputType keyboardType = TextInputType.text, bool obscure = false,
      TextCapitalization capitalization = TextCapitalization.none}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: AppSpacing.xl),
      child: Container(
        padding: const EdgeInsets.all(AppSpacing.lg),
        decoration: BoxDecoration(
          color: AppColors.inputBg, borderRadius: BorderRadius.circular(AppRadius.lg)),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(label, style: const TextStyle(fontSize: AppFontSizes.xs, fontWeight: FontWeight.w600,
                color: AppColors.textSecondary, letterSpacing: 1)),
            TextField(
              controller: controller, keyboardType: keyboardType, obscureText: obscure,
              textCapitalization: capitalization,
              style: const TextStyle(fontSize: AppFontSizes.xl, fontWeight: FontWeight.w600, color: AppColors.text, letterSpacing: 1),
              decoration: InputDecoration(hintText: hint, border: InputBorder.none,
                  contentPadding: EdgeInsets.zero, isDense: true,
                  hintStyle: const TextStyle(color: AppColors.placeholder)),
            ),
          ],
        ),
      ),
    );
  }

  Widget _backButton() {
    return GestureDetector(
      onTap: () {
        if (_step > 1) {
          setState(() => _step = 1);
          _fadeController.reset();
          _fadeController.forward();
        } else {
          Navigator.of(context).pop();
        }
      },
      child: Container(
        width: 40, height: 40,
        decoration: BoxDecoration(color: AppColors.bgLight, borderRadius: BorderRadius.circular(20)),
        alignment: Alignment.center,
        child: const Text('←', style: TextStyle(fontSize: 22, fontWeight: FontWeight.w700, color: AppColors.text)),
      ),
    );
  }
}
